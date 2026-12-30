import { useEffect, useMemo, useState } from 'react';
import { audioCatalogApi } from '../../../services/audioCatalogApi';

type Wave = { durationMs: number; peaks: number[] };

// The catalog measures the original, while the preview starts at zero and may be shorter.
export function previewEnvelope(wave: Wave, duration: number) {
  if (!duration || !wave.peaks.length || !Number.isFinite(duration)) return '';
  const fraction = wave.durationMs > 0 ? Math.min(1, duration * 1000 / wave.durationMs) : 1;
  const bins = wave.peaks.length * fraction;
  const peaks = wave.peaks.slice(0, Math.ceil(bins)).map(p => Number.isFinite(p) ? Math.max(0, p) : 0);
  const max = peaks.reduce((highest, p) => Math.max(highest, p), 0);
  if (!max) return '';
  // One mirrored envelope, normalized to the loudest visible peak. Preserve silence.
  const points = peaks.map((p, index) => {
    const x = (index + Math.min(index + 1, bins)) / 2 / bins * 1000;
    return { x: x.toFixed(2), amplitude: 21 * p / max };
  });
  const upper = points.map(p => p.x + ',' + (22 - p.amplitude).toFixed(2));
  const lower = points.map(p => p.x + ',' + (22 + p.amplitude).toFixed(2)).reverse();
  return 'M0,22 L' + upper.join(' ') + ' 1000,22 ' + lower.join(' ') + ' Z';
}

export function WaveProgress({ path, progress }: { path: string; progress: number }) {
  const played = Math.min(1, Math.max(0, progress)) * 100;
  return <svg aria-label="Audio preview waveform" role="img" viewBox="0 0 1000 44" preserveAspectRatio="none"
    style={{ display: 'block', width: '100%', height: 44, marginBottom: 3 }}>
    <path d="M0 22H1000" stroke="#484957" />
    <path d={path} fill="#797b8c" />
    <path d={path} fill="#60d6c4" style={{ clipPath: 'inset(0 ' + (100 - played) + '% 0 0)' }} />
    <line x1={played * 10} x2={played * 10} y1={0} y2={44} stroke="#d5bd86" strokeWidth={1.5} vectorEffect="non-scaling-stroke" />
  </svg>;
}

export function PreviewWaveform({ id, duration, time }: { id: string; duration: number; time: number }) {
  const [wave, setWave] = useState<Wave>();
  useEffect(() => {
    const controller = new AbortController();
    setWave(undefined);
    void audioCatalogApi.waveform(id, controller.signal).then(data => {
      if (!controller.signal.aborted && Array.isArray(data.peaks)) setWave(data);
    }).catch(() => { /* Keep the seek slider usable if the optional waveform is unavailable. */ });
    return () => controller.abort();
  }, [id]);
  const path = useMemo(() => wave ? previewEnvelope(wave, duration) : '', [wave, duration]);
  return path ? <WaveProgress path={path} progress={time / duration} /> : null;
}
