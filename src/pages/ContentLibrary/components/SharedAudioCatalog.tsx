import { useEffect, useState } from "react";
import { AlertTriangle, Check, Info, Music2, RefreshCw } from "lucide-react";
import { toast } from "sonner";
import {
  audioCatalogApi,
  AUDIO_CATALOG_CATEGORIES,
  catalogLibraryItem,
  type CatalogAudioAsset,
  type CatalogAudioQuery,
} from "../../../services/audioCatalogApi";
import { Skeleton } from "../../../components/ui/skeleton";
import { EmptyState } from "../../../components/common/EmptyState";
import { LibraryAudioRow, useLibraryAudio } from "./LibraryAudio";
import "./sharedAudioCatalog.css";

export function SharedAudioCatalog({
  onSelect,
}: {
  onSelect?: (contentId: string) => void;
}) {
  const [counts,setCounts]=useState<Record<string,number>>({});
  const [query, setQuery] = useState<CatalogAudioQuery>({ page: 1 }),
    [search, setSearch] = useState(""),
    [items, setItems] = useState<CatalogAudioAsset[]>([]),
    [loading, setLoading] = useState(true),
    [error, setError] = useState(""),
    [unavailable, setUnavailable] = useState(false),
    [retry, setRetry] = useState(0),
    [more, setMore] = useState(false),
    [selecting, setSelecting] = useState(""),
    [selected, setSelected] = useState<Record<string, string>>(
      Object.create(null),
    );
  const player = useLibraryAudio(JSON.stringify(query));
  useEffect(() => {
    const timer = setTimeout(
      () =>
        setQuery((value) =>
          value.q === (search.trim() || undefined)
            ? value
            : { ...value, q: search.trim() || undefined, page: 1 },
        ),
      250,
    );
    return () => clearTimeout(timer);
  }, [search]);
  useEffect(() => {
    const abort = new AbortController();
    setLoading(true);
    setError("");
    setUnavailable(false);
    setItems([]);
    void audioCatalogApi
      .capabilities(abort.signal)
      .then((capability) => {
        if (!capability.available) {
          if (!abort.signal.aborted) {
            setUnavailable(true);
            setLoading(false);
          }
          return;
        }
        return audioCatalogApi.list(query, abort.signal).then((result) => {
          if (abort.signal.aborted) return;
          if (!Array.isArray(result.items)) throw Error("Unreadable catalog");
          setCounts(result.categoryCounts??{});setItems(result.items);
          setMore(result.hasMore);
        });
      })
      .catch(() => {
        if (!abort.signal.aborted)
          setError("Audio catalog could not load. Try again.");
      })
      .finally(() => {
        if (!abort.signal.aborted) setLoading(false);
      });
    return () => abort.abort();
  }, [query, retry]);
  const filter = (value: Partial<CatalogAudioQuery>) =>
    setQuery((old) => ({ ...old, ...value, page: 1 }));
  const useAsset = async (asset: CatalogAudioAsset) => {
    if (selecting) return;
    setSelecting(asset.id);
    try {
      const result = await audioCatalogApi.select(asset.id);
      setSelected((old) => ({ ...old, [asset.id]: result.contentId }));
      onSelect?.(result.contentId);
      toast.success("Audio added to your library.");
    } catch {
      toast.error(
        "This audio could not be selected. It may no longer be published.",
      );
    } finally {
      setSelecting("");
    }
  };
  return (
    <section className="shared-audio-catalog" aria-label="Shared Audio Library">
      {player.element}
      {player.error && (
        <div role="alert" className="library-notice">
          <AlertTriangle size={16} />
          {player.error}
        </div>
      )}
      <header>
        <Music2 size={18} />
        <h2>Audio Library</h2>
        <span>{items.some(item=>item.uatOnly)?'Includes private UAT audio':'Published catalog'}</span>
      </header>
      <nav aria-label="Audio catalog categories">
        <button
          aria-pressed={!query.category}
          onClick={() => filter({ category: undefined })}
        >
          All audio
        </button>
        {AUDIO_CATALOG_CATEGORIES.map(([id, label]) => (
          <button
            key={id}
            aria-pressed={query.category === id}
            onClick={() => filter({ category: id })}
          >
            {label} · {counts[id]??0}
          </button>
        ))}
      </nav>
      <div className="catalog-audio-filters">
        <input
          type="search"
          aria-label="Search shared audio"
          placeholder="Search audio"
          value={search}
          onChange={(event) => setSearch(event.target.value)}
        />
        <input
          aria-label="Genre filter"
          placeholder="Genre"
          value={query.genre ?? ""}
          onChange={(event) =>
            filter({ genre: event.target.value || undefined })
          }
        />
        <input
          aria-label="Mood filter"
          placeholder="Mood"
          value={query.mood ?? ""}
          onChange={(event) =>
            filter({ mood: event.target.value || undefined })
          }
        />
        <select
          aria-label="Energy filter"
          value={query.energy ?? ""}
          onChange={(event) =>
            filter({ energy: event.target.value || undefined })
          }
        >
          <option value="">Any energy</option>
          {["low", "medium", "high"].map((value) => (
            <option key={value}>{value}</option>
          ))}
        </select>
        <select
          aria-label="Audio duration filter"
          value={query.maxDurationMs ?? ""}
          onChange={(event) =>
            filter({
              maxDurationMs: event.target.value
                ? Number(event.target.value)
                : undefined,
            })
          }
        >
          <option value="">Any duration</option>
          <option value="10000">Under 10 seconds</option>
          <option value="30000">Under 30 seconds</option>
          <option value="60000">Under 1 minute</option>
        </select>
        <select
          aria-label="Instrumental filter"
          value={query.instrumental ?? ""}
          onChange={(event) =>
            filter({ instrumental: event.target.value || undefined })
          }
        >
          <option value="">Any instrumentation</option>
          <option value="true">Verified instrumental</option>
          <option value="false">Verified vocal</option>
        </select>
        <select
          aria-label="Loop filter"
          value={query.loopSuitability ?? ""}
          onChange={(event) =>
            filter({ loopSuitability: event.target.value || undefined })
          }
        >
          <option value="">Any loop suitability</option>
          <option value="seamless">Seamless</option>
          <option value="needs-crossfade">Needs crossfade</option>
          <option value="one-shot">One-shot</option>
        </select>
      </div>
      {unavailable ? (
        <div className="library-notice" role="status">
          <Info size={16} />
          <span>
            The shared catalog is awaiting activation. Your saved audio is
            unchanged.
          </span>
        </div>
      ) : error ? (
        <div className="library-notice" role="alert">
          <AlertTriangle size={16} />
          {error}
          <button onClick={() => setRetry((value) => value + 1)}>
            <RefreshCw size={13} />
            Retry
          </button>
        </div>
      ) : loading ? (
        <div className="catalog-audio-list" aria-label="Loading audio catalog">
          {[0, 1, 2].map((id) => (
            <Skeleton key={id} className="h-28 rounded-lg" />
          ))}
        </div>
      ) : !items.length ? (
        <EmptyState
          compact
          title="No matching audio"
          description="Check filters or ask your administrator about catalog availability. Drafts are private."
        />
      ) : (
        <div className="catalog-audio-list">
          {items.map((asset) => (
            <div className="catalog-audio-entry" key={asset.id}>
              <div className="flex gap-2 items-center px-3 pt-2 text-xs text-muted-foreground">
              {asset.uatOnly&&<strong className="text-amber-300">Local UAT only</strong>}
              {asset.sourceCategory&&<span>Source · {asset.sourceCategory}</span>}
              {asset.metadata.manuallyReviewed?<span>Reviewed · {[...asset.metadata.manuallyReviewed.genres,...asset.metadata.manuallyReviewed.moods,asset.metadata.manuallyReviewed.energy].join(' · ')}</span>:typeof asset.suggested==='string'?<span>Suggested · {asset.suggested}</span>:null}
              </div>
              <LibraryAudioRow
                item={catalogLibraryItem(asset)}
                transport={player}
                actions={
                  <button
                    className="catalog-use-audio"
                    disabled={!!selecting || Object.hasOwn(selected, asset.id)}
                    onClick={() => void useAsset(asset)}
                  >
                    {Object.hasOwn(selected, asset.id) ? (
                      <>
                        <Check size={12} />
                        Added
                      </>
                    ) : selecting === asset.id ? (
                      "Adding…"
                    ) : (
                      "Use audio"
                    )}
                  </button>
                }
              />
              <details>
                <summary>License &amp; details</summary>
                <dl>
                  <dt>Creator</dt>
                  <dd>{asset.source.creator}</dd>
                  <dt>License</dt>
                  <dd>{asset.license.id}</dd>
                  {asset.metadata.measured && (
                    <>
                      <dt>Source duration</dt>
                      <dd>
                        {(asset.metadata.measured.durationMs / 1000).toFixed(2)}
                        s
                      </dd>
                    </>
                  )}
                  {asset.metadata.manuallyReviewed && (
                    <>
                      <dt>Genre / mood</dt>
                      <dd>
                        {[
                          ...asset.metadata.manuallyReviewed.genres,
                          ...asset.metadata.manuallyReviewed.moods,
                        ].join(" · ") || "Not classified"}
                      </dd>
                    </>
                  )}
                </dl>
                <a href={asset.source.pageUrl} target="_blank" rel="noreferrer">
                  Source evidence
                </a>
              </details>
            </div>
          ))}
        </div>
      )}
      {!loading && !unavailable && !error && (
        <footer>
          <button
            disabled={query.page <= 1}
            onClick={() =>
              setQuery((value) => ({ ...value, page: value.page - 1 }))
            }
          >
            Previous
          </button>
          <span>Page {query.page}</span>
          <button
            disabled={!more}
            onClick={() =>
              setQuery((value) => ({ ...value, page: value.page + 1 }))
            }
          >
            Next
          </button>
        </footer>
      )}
    </section>
  );
}
