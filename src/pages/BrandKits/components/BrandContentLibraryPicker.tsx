import React, { useEffect, useState } from 'react';
import { resolveBaseGatewayUrl } from '../../../services/apiClient';
import { getAccessToken } from '../../../services/auth/authService';
import { AuthenticatedImage } from '../../../components/AuthenticatedImage';
import { Button } from '../../../components/ui/button';
import { Skeleton } from '../../../components/ui/skeleton';
import { EmptyState } from '../../../components/common/EmptyState';
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogDescription } from '../../../components/ui/dialog';
import { useContentLibrary } from '../../ContentLibrary/lib/useContentLibrary';
import { canReuseLibraryContent } from '../../ContentLibrary/lib/libraryModel';
import { readLibraryImageFile } from '../lib/contentLibraryAsset';

/** Uses the same bounded library query while retaining Brand Kit attachment consent. */
export function BrandContentLibraryPicker({ roleLabel, onClose, onSelect }: {
  roleLabel: string; onClose: () => void; onSelect: (file: File) => Promise<void>;
}) {
  const [search, setSearch] = useState(''), [query, setQuery] = useState('');
  const [selected, setSelected] = useState<string>(), [consent, setConsent] = useState(false), [busy, setBusy] = useState(false), [error, setError] = useState('');
  useEffect(() => { const timer = setTimeout(() => setQuery(search), 300); return () => clearTimeout(timer); }, [search]);
  useEffect(() => { setSelected(undefined); setConsent(false); }, [query]);
  const library = useContentLibrary({ studio: 'all', view: 'assets', category: 'visuals', mediaType: 'image', status: 'all', q: query, sort: 'newest' });
  // Ad virtual records cannot be converted to ContentEntity references by this adapter.
  const items = library.items.filter(item => canReuseLibraryContent(item, 'image'));
  async function attach() {
    if (!selected || !consent || busy) return; setBusy(true); setError('');
    try { const file = await readLibraryImageFile(selected, getAccessToken() || '', resolveBaseGatewayUrl()); await onSelect(file); onClose(); }
    catch (reason) { setError(reason instanceof Error ? reason.message : 'Image could not be attached.'); }
    finally { setBusy(false); }
  }
  return <Dialog open onOpenChange={open => { if (!open && !busy) onClose(); }}><DialogContent className="sm:max-w-4xl max-h-[90dvh] overflow-y-auto">
    <DialogHeader><DialogTitle>Select from your Content Library</DialogTitle><DialogDescription>Attach an existing image as {roleLabel}. This copies its original image into this Brand Kit through the secure upload flow. The source content stays unchanged. It does not approve the image for generation.</DialogDescription></DialogHeader>
    <input aria-label="Search Content Library images" className="rounded-md border bg-background p-2 text-sm" placeholder="Search your images…" maxLength={160} value={search} onChange={event => setSearch(event.target.value)} />
    {(error || library.error) && <div role="alert" className="text-xs text-amber-300"><p>{error || library.error}</p><Button variant="outline" size="sm" onClick={library.refresh}>Retry</Button></div>}
    {library.loading ? <div className="grid grid-cols-3 gap-3" aria-label="Loading images">{[0, 1, 2].map(index => <Skeleton key={index} className="h-28" />)}</div> : <div className="grid grid-cols-2 sm:grid-cols-3 gap-3">{items.map(item => <button key={item.id} disabled={busy} aria-pressed={selected === item.id} className={`rounded-lg border overflow-hidden text-left ${selected === item.id ? 'ring-2 ring-primary' : ''}`} onClick={() => { setSelected(item.id); setConsent(false); }}>
      <div className="flex items-center justify-center h-28 w-full bg-muted/30">{item.thumbnailPath ? <AuthenticatedImage src={item.thumbnailPath} alt={item.title} disableRemoteFallback loading="lazy" wrapperClassName="h-full w-full" className="h-full w-full object-contain" /> : <span className="text-xs text-muted-foreground">Preview unavailable</span>}</div><span className="block p-2 text-xs truncate">{item.title || 'Untitled image'}</span>
    </button>)}</div>}
    {!library.loading && !items.length && !library.error && <EmptyState compact title="No matching image candidates" description="Try another search, upload an authorized image, or browse the next page." />}
    <div className="flex gap-2">{library.hasPrevious && <Button variant="ghost" size="sm" disabled={busy || library.paging} onClick={() => void library.loadPage('previous')}>Earlier images</Button>}{library.hasMore && <Button variant="outline" size="sm" disabled={busy || library.paging} onClick={() => void library.loadPage('next')}>{library.paging ? 'Loading…' : 'Load more images'}</Button>}</div>
    <label className="flex items-start gap-2 text-sm"><input type="checkbox" checked={consent} disabled={!selected || busy} onChange={event => setConsent(event.target.checked)} />I have permission to use this image for this Brand Kit.</label>
    <div className="flex justify-end gap-2"><Button variant="outline" disabled={busy} onClick={onClose}>Cancel</Button><Button disabled={!selected || !consent || busy} onClick={() => void attach()}>{busy ? 'Attaching…' : 'Attach selected image'}</Button></div>
  </DialogContent></Dialog>;
}
