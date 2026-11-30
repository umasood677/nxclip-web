import { useEffect, useRef, useState } from 'react';
import { Loader2 } from 'lucide-react';
import { CANONICAL_FACE_OPTIONS } from '../../lib/clipTypography/canonicalFaces';
import { canonicalBrowserFamily, loadCanonicalFace } from '../../lib/clipTypography/canonicalLayout';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '../ui/select';

const items = Object.fromEntries(CANONICAL_FACE_OPTIONS.map(face => [face.id, face.label]));

export function StudioFontPicker({ value, onChange, disabled = false, text = 'Aa' }: {
  value: string; onChange: (faceId: string) => void; disabled?: boolean; text?: string;
}) {
  const [ready, setReady] = useState(false);
  const [error, setError] = useState(false);
  const [attempt, setAttempt] = useState(0);
  const [pending, setPending] = useState(false);
  const selection = useRef(0);
  useEffect(() => {
    let active = true;
    setError(false);
    // Load full static faces once through the shared, deduplicating loader.
    // Never show a font sample in an unloaded fallback face.
    void Promise.all(CANONICAL_FACE_OPTIONS.map(face => loadCanonicalFace(face.id)))
      .then(() => { if (active) setReady(true); })
      .catch(() => { if (active) setError(true); });
    return () => { active = false; selection.current++; };
  }, [attempt]);
  const sample = (id: string, preview = true) => {
    const face = CANONICAL_FACE_OPTIONS.find(item => item.id === id);
    return <span className="truncate" style={preview && ready && face ? {
      fontFamily: `"${canonicalBrowserFamily(id)}"`, fontWeight: face.weight,
      fontStyle: face.style, fontSynthesis: 'none',
    } : undefined}>{face?.label ?? 'Font'}</span>;
  };
  return <div className="space-y-1">
    <Select value={value} items={items} disabled={disabled || !ready || pending}
      onValueChange={async id => {
        if (!id) return;
        const request = ++selection.current;
        setPending(true); setError(false);
        try {
          await loadCanonicalFace(id, text || 'Aa');
          if (request === selection.current) onChange(id);
        } catch { if (request === selection.current) setError(true); }
        finally { if (request === selection.current) setPending(false); }
      }}>
      <SelectTrigger className="h-11 w-full rounded-lg border-border/50 bg-muted/30 text-xs" aria-label="Font" aria-busy={!ready || pending}>
        {(!ready || pending) && !error && <Loader2 className="size-3.5 animate-spin" aria-hidden="true" />}
        <SelectValue>{(id: string | null) => !ready ? (error ? 'Fonts unavailable' : 'Loading fonts…') : sample(id ?? value, false)}</SelectValue>
      </SelectTrigger>
      <SelectContent alignItemWithTrigger={false} className="max-h-72">
        {CANONICAL_FACE_OPTIONS.map(face => <SelectItem key={face.id} value={face.id} label={face.label} className="min-h-10 text-sm">
          {sample(face.id)}
        </SelectItem>)}
      </SelectContent>
    </Select>
    {error && <div role="alert" className="text-xs text-destructive">Could not load this font. Your current font is unchanged. <button type="button" className="underline" onClick={() => setAttempt(value => value + 1)}>Retry</button></div>}
  </div>;
}
