import { useEffect, useState } from 'react';
import { ImagePlus, LoaderCircle, RefreshCw } from 'lucide-react';
import { Button } from '../../../components/ui/button';
import { contentLibraryApi, type LibraryItem, type LibraryThumbnailCapabilities, type LibraryThumbnailJob } from '../../../services/contentLibraryApi';
/** Reads capability on opening details; generating a derivative always requires a click. */
export function LibraryThumbnailAction({ item, onReady }: { item: LibraryItem; onReady: () => void }) {
  const [capability, setCapability] = useState<LibraryThumbnailCapabilities>();
  const [job, setJob] = useState<LibraryThumbnailJob>();
  const [phase, setPhase] = useState(''), [busy, setBusy] = useState(false), [error, setError] = useState('');
  useEffect(() => { const controller = new AbortController(); contentLibraryApi.capabilities(controller.signal).then(value => { if (!controller.signal.aborted) setCapability(value); }).catch(() => { if (!controller.signal.aborted) setError('Thumbnail preparation is not available in this runtime.'); }); return () => controller.abort(); }, []);
  const check = async () => {
    if (!job) return; setBusy(true); setError('');
    try { const status = await contentLibraryApi.thumbnailStatus(item, job.jobId); setPhase(status.phase); if (status.phase === 'completed') onReady(); if (status.phase === 'failed') setError(status.message || 'Thumbnail preparation failed. You can review a new attempt.'); }
    catch { setError('The thumbnail status could not be checked. The saved media is unchanged.'); }
    finally { setBusy(false); }
  };
  const prepare = async () => { setBusy(true); setError(''); try { const next = job ? await contentLibraryApi.retryThumbnail(item, job.jobId) : await contentLibraryApi.prepareThumbnail(item); setJob(next); setPhase(next.phase); } catch { setError('Thumbnail preparation could not start. Check runtime activation before trying again.'); } finally { setBusy(false); } };
  if (item.thumbnailPath || item.source?.kind !== 'content' || !['image', 'video'].includes(item.mediaType)) return null;
  return <section className="space-y-2 border-t border-white/10 pt-3"><p className="text-xs text-zinc-400">A lightweight preview is not available. Preparing one uses the existing saved media.</p>
    <div className="flex flex-wrap items-center gap-2"><Button size="sm" variant="outline" disabled={!capability?.thumbnails.available || busy || !!job && !['failed', 'cancelled'].includes(phase)} title={capability?.thumbnails.reason || error || 'Checking runtime capability'} onClick={() => void prepare()}>{busy ? <LoaderCircle size={13} className="animate-spin" /> : <ImagePlus size={13} />}{job ? 'Prepare new thumbnail' : 'Prepare thumbnail'}</Button>
      {job?.runPath && !['completed', 'failed', 'cancelled'].includes(phase) && <Button size="sm" variant="outline" disabled={busy} onClick={async () => { setBusy(true); setError(''); try { await contentLibraryApi.runThumbnail(job.runPath!, item.id, job.jobId); await check(); } catch { setError('The thumbnail worker could not finish. Check its saved status before starting again.'); } finally { setBusy(false); } }}>Run preparation</Button>}
      {job && <Button size="sm" variant="ghost" disabled={busy} onClick={() => void check()}><RefreshCw size={13} />Check status</Button>}
      {phase && <span className="text-xs text-violet-200">{phase.replace(/_/g, ' ')}</span>}
    </div>{(error || capability && !capability.thumbnails.available) && <p role="status" className="text-xs text-amber-300">{error || capability?.thumbnails.reason || 'Thumbnail preparation needs the local migration and worker activation.'}</p>}
  </section>;
}
