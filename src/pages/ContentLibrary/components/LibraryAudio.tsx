import { useCallback, useEffect, useRef, useState } from 'react';
import { LoaderCircle, Mic2, Pause, Play, Volume2 } from 'lucide-react';
import { buildGatewayProxyUrl } from '../../../lib/authenticatedMediaUrl';
import { AuthenticatedImage } from '../../../components/AuthenticatedImage';
import { libraryKey, type LibraryItem } from '../../../services/contentLibraryApi';
import { audioTimelineClock, recordingClock, recordingDuration, libraryStatusLabel } from '../lib/libraryModel';

/** One demand-loaded transport for the entire library, never one player per row. */
export function useLibraryAudio(viewKey: string) {
  const ref = useRef<HTMLAudioElement>(null);
  const [active, setActive] = useState<string>();
  const [playing, setPlaying] = useState(false);
  const [loading, setLoading] = useState(false);
  const [time, setTime] = useState(0);
  const [duration, setDuration] = useState(0);
  const [volume, setVolume] = useState(1);
  const [error, setError] = useState('');
  const intent = useRef(0);
  const stop = useCallback(() => { intent.current++; const audio = ref.current; audio?.pause(); audio?.removeAttribute('src'); audio?.load(); setActive(undefined); setPlaying(false); setLoading(false); setTime(0); setDuration(0); setError(''); }, []);
  useEffect(() => { stop(); return stop; }, [viewKey, stop]);
  useEffect(() => {
    const pauseForOtherMedia = (event: Event) => { if (event.target instanceof HTMLMediaElement && event.target !== ref.current) ref.current?.pause(); };
    document.addEventListener('play', pauseForOtherMedia, true);
    return () => document.removeEventListener('play', pauseForOtherMedia, true);
  }, []);
  const toggle = async (item: LibraryItem) => {
    const audio = ref.current; if (!audio || !item.mediaPath) return;
    const version = ++intent.current;
    if (active === libraryKey(item) && playing) { audio.pause(); return; }
    setError(''); setLoading(true);
    if (active !== libraryKey(item)) { audio.pause(); setTime(0); setDuration(0); audio.src = buildGatewayProxyUrl(item.mediaPath); setActive(libraryKey(item)); }
    try { await audio.play(); } catch { if (version === intent.current) { setError('This recording could not be played. Try Play again or open its project.'); setLoading(false); } }
  };
  return { active, playing, loading, time, duration, volume, error, toggle, stop,
    seek: (value: number) => { if (ref.current && Number.isFinite(value)) ref.current.currentTime = value; },
    changeVolume: (value: number) => { if (ref.current) ref.current.volume = value; setVolume(value); },
    element: <audio ref={ref} preload="none" onPlay={() => { document.querySelectorAll('audio').forEach(other => { if (other !== ref.current) other.pause(); }); setPlaying(true); setLoading(false); }} onPause={() => setPlaying(false)}
      onWaiting={() => setLoading(true)} onPlaying={() => setLoading(false)} onEnded={() => { setPlaying(false); setLoading(false); }}
      onTimeUpdate={event => setTime(event.currentTarget.currentTime)}
      onLoadedMetadata={event => setDuration(Number.isFinite(event.currentTarget.duration) ? event.currentTarget.duration : 0)}
      onError={event => { if (!event.currentTarget.getAttribute('src')) return; setPlaying(false); setLoading(false); setError('This recording is unavailable. Try again or open its project.'); }} /> };
}
export type LibraryAudioTransport = ReturnType<typeof useLibraryAudio>;
export function LibraryAudioRow({ item, transport, actions, selection }: {
  item: LibraryItem; transport: LibraryAudioTransport; actions: React.ReactNode; selection?: React.ReactNode;
}) {
  const active = transport.active === libraryKey(item);
  const [portraitFailed, setPortraitFailed] = useState(false);
  useEffect(() => setPortraitFailed(false), [item.audio?.portraitPath]);
  const actualMs = active && transport.duration > 0 ? transport.duration * 1000 : item.audio?.durationMs;
  return <article className="library-audio-row">
    {selection}
    <button className="library-audio-play relative overflow-hidden" aria-label={`${active && transport.playing ? 'Pause' : 'Play'} ${item.title}`} disabled={!item.mediaPath}
      onClick={() => void transport.toggle(item)}>
      {item.audio?.portraitPath && !portraitFailed ? <AuthenticatedImage src={item.audio.portraitPath} alt={`${item.audio.speakerName || 'Speaker'} portrait`} disableRemoteFallback loading="lazy" wrapperClassName="!absolute !inset-0 !h-full !w-full" className="h-full w-full object-cover" onError={() => setPortraitFailed(true)} /> : <Mic2 size={19} className="text-violet-200/60" aria-label="Voice recording" />}
      <span className="absolute bottom-0 right-0 flex h-5 w-5 items-center justify-center rounded-tl-md bg-[#191520e8] text-[#d8c18a]">{active && transport.loading ? <LoaderCircle className="animate-spin" size={12} /> : active && transport.playing ? <Pause size={12} /> : <Play size={12} />}</span>
    </button>
    <div className="min-w-0 flex-1">
      <div className="flex flex-wrap items-center gap-x-2 gap-y-1"><h3 className="text-[13px] font-semibold text-zinc-100">{item.title}</h3><span className="library-status" data-status={item.status}>{libraryStatusLabel(item)}</span></div>
      <div className="mt-1 flex flex-wrap items-center gap-x-2 text-[11px] text-zinc-400"><Mic2 size={12} /><span>{item.purpose || 'Audio recording'}</span>{item.project && <span>· {item.project.title}</span>}{item.direction && <span>· {item.direction.title}</span>}</div>
      {item.audio?.excerpt && <p className="mt-1.5 line-clamp-2 text-xs italic leading-relaxed text-violet-100/80">“{item.audio.excerpt}”</p>}
      <div className="mt-2 flex flex-wrap items-center gap-x-3 gap-y-1 text-[11px] text-zinc-400">
        <span>{recordingDuration(actualMs)}{actualMs != null && ' recording'}</span>
        {item.audio?.assignedStartMs != null && item.audio?.assignedEndMs != null && <span>Assigned {audioTimelineClock(item.audio.assignedStartMs)} – {audioTimelineClock(item.audio.assignedEndMs)}</span>}
        {item.audio?.recordingState === 'superseded' && <span>Previous recording</span>}
      </div>
      {active && <div className="mt-2 space-y-1.5">
        <div className="flex items-center gap-2"><input aria-label={`Seek ${item.title}`} className="min-w-0 flex-1 accent-[#d5be86]" type="range" min={0} max={transport.duration || 1} step={0.01} value={Math.min(transport.time, transport.duration || 1)} onChange={event => transport.seek(Number(event.target.value))} /><span className="tabular-nums text-[11px] text-zinc-400">{recordingClock(transport.time * 1000)} / {recordingClock(actualMs)}</span></div>
        <div className="flex items-center gap-2"><Volume2 size={13} className="text-zinc-400" /><input className="w-20 accent-[#d5be86]" aria-label="Audio volume" type="range" min={0} max={1} step={0.05} value={transport.volume} onChange={event => transport.changeVolume(Number(event.target.value))} /></div>
        {transport.error && <p className="text-xs text-amber-300" role="alert">{transport.error}</p>}
      </div>}
    </div>
    {actions}
  </article>;
}
