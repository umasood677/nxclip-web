import {clipListingAspect,clipProjectAspect,clipListingSpan} from '@/lib/clipListingAspect';
import {ClipListingDetails} from './ClipListingDetails';
import {clipCarouselPageOffset} from './clipCarouselPaging';
import { useEffect, useRef, useState, type CSSProperties } from "react";
import { Link, useSearchParams } from "react-router-dom";
import {
  Film,
  Image as ImageIcon,
  Sparkles,
  ArrowRight,
  ArrowLeft,
  RefreshCw,
  Download,
  ChevronLeft,
  ChevronRight,
  Pause,
  Play,
} from "lucide-react";
import { Button } from "@/components/ui/button";
import { Skeleton } from "@/components/ui/skeleton";
import { EmptyState } from "@/components/common/EmptyState";
import { AuthenticatedMediaPreview } from "@/components/AuthenticatedMediaPreview";
import { StudioPlanBanner } from "@/components/StudioPlanBanner";
import { useCreatorStudioContext } from "@/hooks/useCreatorStudioContext";
import { buildStudioHrefForPlanDay } from "@/lib/weekPlan";
import { contentApi, type ContentDto } from "@/services/apiClient";
import {
  clipModeForPlan,
  clipEntryMode,
  clipStudioModes,
  clipWorkspaceHref,
  clipProjectHref,
  clipProjectStatus,
} from "./clipStudioEntryModel";
import { ClipAnimationWorkspace } from "./ClipAnimationWorkspace";
import { ClipFootageWorkspace } from "./ClipFootageWorkspace";
import { exportSavedClip } from "./exportSavedClip";
import { toast } from "sonner";
import "../ClipEditor/clipStudioV3.css";
export default function ClipStudioV3() {
  const [query] = useSearchParams(),
    mode = clipEntryMode(query),
    asset = query.get("asset");
  const context = useCreatorStudioContext("clip");
  const [previewRatios,setPreviewRatios]=useState<Record<string,number>>({});
  const [items, setItems] = useState<ContentDto[]>([]),
    [loading, setLoading] = useState(true),
    [failed, setFailed] = useState(false),
    [attempt, setAttempt] = useState(0);
  const [status, setStatus] = useState("");
  const [page, setPage] = useState(0);
  const [hasMore, setHasMore] = useState(true);
  const [playing, setPlaying] = useState(true);
  const [fullPreview, setFullPreview] = useState<string | null>(null);
  const rail = useRef<HTMLDivElement>(null);
  const sentinel = useRef<HTMLDivElement>(null);
  const drag = useRef<{ x: number; scroll: number; moved: boolean } | null>(
    null,
  );
  const [edges, setEdges] = useState({ left: false, right: false });
  const updateEdges = () => {
    const el = rail.current;
    if (el) {
      setEdges({
        left: el.scrollLeft > 2,
        right: el.scrollLeft + el.clientWidth < el.scrollWidth - 2,
      });
    }
  };
  const moveClipPage=(direction:-1|1,from?:number)=>{
    const el=rail.current;if(!el)return;
    const gap=parseFloat(getComputedStyle(el).columnGap)||12;
    el.scrollTo({left:clipCarouselPageOffset(from??el.scrollLeft,el.clientWidth,gap,direction,el.scrollWidth),behavior:window.matchMedia('(prefers-reduced-motion: reduce)').matches?'instant':'smooth'});
  };
  useEffect(() => {
    const el = rail.current;
    if (!el) return;
    const resize = new ResizeObserver(updateEdges);
    resize.observe(el);
    updateEdges();
    return () => resize.disconnect();
  }, [items.length, loading]);
  useEffect(() => {
    if (!sentinel.current || !rail.current || loading || failed || !hasMore)
      return;
    const observer = new IntersectionObserver(
      ([entry]) => {
        if (entry.isIntersecting) setPage((value) => value + 1);
      },
      { root: rail.current, rootMargin: "0px 240px 0px 0px" },
    );
    observer.observe(sentinel.current);
    return () => observer.disconnect();
  }, [items.length, loading, failed, hasMore]);
  const plannedMode = clipModeForPlan(context.dueToday);
  useEffect(() => {
    if (mode) return;
    let active = true;
    setLoading(true);
    setFailed(false);
    void contentApi
      .listClipProjects({ limit: 6, offset: page * 6, status })
      .then((rows) => {
        if (active) {
          setItems((previous) => {
            const merged = page === 0 ? rows : [...previous, ...rows];
            return [...new Map(merged.map((row) => [row.id, row])).values()];
          });
          setHasMore(rows.length === 6);
        }
      })
      .catch(() => {
        if (active) setFailed(true);
      })
      .finally(() => {
        if (active) setLoading(false);
      });
    return () => {
      active = false;
    };
  }, [attempt, mode, page, status]);
  const icons = { animate: ImageIcon, footage: Film, ai: Sparkles };
  return (
    <div className="clip-studio-v3 clip-studio-entry space-y-3 pb-6">
      <nav
        aria-label="Breadcrumb"
        className="clip-entry-breadcrumb flex min-h-6 flex-wrap items-center gap-2 text-xs text-muted-foreground"
      >
        <Link
          to={mode ? "/create/clip" : "/dashboard"}
          aria-label={mode ? "Back to Clip Studio" : "Back to Home"}
          className="inline-flex items-center hover:text-foreground"
        >
          <ArrowLeft className="h-3.5 w-3.5" />
        </Link>
        <Link to="/dashboard" className="hover:text-foreground">
          Home
        </Link>
        <span>/</span>
        {mode ? (
          <>
            <Link to="/create/clip" className="hover:text-foreground">
              Clip Studio
            </Link>
            <span>/</span>
            <span className="text-foreground">
              {clipStudioModes.find((row) => row.id === mode)?.title}
            </span>
          </>
        ) : (
          <span className="text-foreground">Clip Studio</span>
        )}
      </nav>
      <StudioPlanBanner
        className="clip-entry-coach"
        toolLabel="Clip Studio"
        categoryLabel={context.categoryLabel}
        niches={context.niches}
        hasWeekPlan={context.hasWeekPlan}
        dueToday={context.dueToday}
        onApplyDue={() => {
          if (context.dueToday)
            window.location.assign(
              buildStudioHrefForPlanDay(
                context.dueToday,
                context.categoryLabel,
                context.niches,
              ),
            );
        }}
        onRequestNicheChange={() => context.setNicheDialogOpen(true)}
        nicheDialogOpen={context.nicheDialogOpen}
        onNicheDialogOpenChange={context.setNicheDialogOpen}
        onConfirmNicheChange={context.confirmNicheChange}
      />
      {mode ? (
        mode === "footage" ? (
          <ClipFootageWorkspace />
        ) : (
          <ClipAnimationWorkspace mode={mode} assetId={asset} />
        )
      ) : (
        <>
          <section aria-label="Clip creation tools" className="space-y-3">
            <div className="flex items-center justify-between gap-3 rounded-lg border border-primary/15 bg-primary/5 px-3 py-2"><span className="text-xs text-muted-foreground">Plan a complete story with scenes, shots and an editable timeline.</span><Button asChild variant="ghost" size="sm"><Link to="/create/story-engine"><Sparkles className="h-3.5 w-3.5"/> AI Story Engine <ArrowRight className="h-3.5 w-3.5"/></Link></Button></div>
            <div className="grid gap-3 md:grid-cols-3">
              {clipStudioModes.map((row) => {
                const Icon = icons[row.id];
                return (
                  <Link
                    key={row.id}
                    to={clipWorkspaceHref(row.id)}
                    className={`clip-tool-card clip-tool-${row.id} group flex min-w-0 flex-col gap-3 rounded-xl border border-border bg-card p-4 transition-colors hover:border-primary/50 hover:bg-primary/5 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary`}
                  >
                    <div className="flex items-center gap-3">
                      <span className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl border border-primary/20 bg-primary/10 text-primary">
                        <Icon className="h-5 w-5" />
                      </span>
                      <div className="min-w-0">
                        <span className="text-[11px] font-medium uppercase tracking-wide text-muted-foreground">
                          {row.id === "animate"
                            ? "Image animation"
                            : row.id === "footage"
                              ? "Video editor"
                              : "AI generation"}
                        </span>
                        <h3 className="text-sm font-semibold text-foreground">
                          {row.title}
                        </h3>
                      </div>
                      {plannedMode === row.id && (
                        <span className="ml-auto rounded-full border border-amber-500/20 bg-amber-500/5 px-2 py-1 text-[11px] text-amber-200">
                          Today
                        </span>
                      )}
                    </div>
                    <ToolGraphic mode={row.id} />
                    <p className="flex-1 text-xs leading-relaxed text-muted-foreground">
                      {row.description}
                    </p>
                    <div className="flex items-center justify-between gap-2 border-t border-border pt-3">
                      <span className="text-[11px] text-muted-foreground">
                        {row.id === "animate"
                          ? "Start with an image"
                          : row.id === "footage"
                            ? "Upload or use saved footage"
                            : "Start with an image + idea"}
                      </span>
                      <span className="inline-flex min-h-9 items-center gap-1.5 rounded-lg border border-primary/20 bg-primary/10 px-3 text-xs font-medium text-primary transition-colors group-hover:bg-primary/20">
                        Start
                        <ArrowRight className="h-3.5 w-3.5" />
                      </span>
                    </div>
                  </Link>
                );
              })}
            </div>
          </section>
          <section
            aria-label="Your clips"
            id="recent-clips"
            className="space-y-3"
          >
            <div className="flex flex-wrap items-center justify-between gap-3">
              <h2 className="text-base font-semibold">
                Your clips{" "}
                {!loading && !hasMore && (
                  <span className="ml-1 text-xs font-normal text-muted-foreground">
                    ({items.length})
                  </span>
                )}
              </h2>
              <div className="ml-auto flex flex-wrap items-center gap-2">
                <label className="sr-only" htmlFor="clip-status">
                  Clip status
                </label>
                <select
                  id="clip-status"
                  value={status}
                  className="rounded-lg border border-border bg-card px-2 text-xs"
                  onChange={(e) => {
                    setItems([]);
                    setPage(0);
                    setHasMore(true);
                    setLoading(true);
                    setStatus(e.target.value);
                    rail.current?.scrollTo({ left: 0 });
                  }}
                >
                  <option value="">All statuses</option>
                  <option value="draft">Draft</option>
                  <option value="published">Published</option>
                  <option value="processing">Processing</option>
                  <option value="failed">Failed / recovery</option>
                </select>
                <Button
                  variant="outline"
                  size="icon"
                  aria-label={
                    playing ? "Pause clip previews" : "Play clip previews"
                  }
                  title={playing ? "Pause previews" : "Play previews"}
                  onClick={() => setPlaying((v) => !v)}
                >
                  {playing ? (
                    <Pause className="h-4 w-4" />
                  ) : (
                    <Play className="h-4 w-4" />
                  )}
                </Button>
                <Button
                  variant="outline"
                  size="icon"
                  aria-label="Previous clips"
                  disabled={!edges.left}
                  onClick={() => moveClipPage(-1)}
                >
                  <ChevronLeft className="h-4 w-4" />
                </Button>
                <Button
                  variant="outline"
                  size="icon"
                  aria-label="More clips"
                  disabled={!edges.right}
                  onClick={() => moveClipPage(1)}
                >
                  <ChevronRight className="h-4 w-4" />
                </Button>
                <Button asChild variant="ghost" className="min-h-11 text-xs">
                  <Link to="/my-content">
                    Content Library
                    <ArrowRight className="h-4 w-4" />
                  </Link>
                </Button>
              </div>
            </div>
            {loading && !items.length ? (
              <div className="clip-saved-list-skeleton flex gap-3 overflow-hidden" aria-label="Loading saved clips">
                {[0, 1, 2, 3, 4, 5].map((index) => (
                  <div key={index} className="clip-saved-card shrink-0 overflow-hidden rounded-xl border border-border">
                    <Skeleton className="clip-saved-preview w-full rounded-none" />
                    <div className="space-y-2 p-2.5"><Skeleton className="h-3 w-3/4" /><Skeleton className="h-3 w-1/2" /><Skeleton className="h-6 w-full" /></div>
                  </div>
                ))}
              </div>
            ) : failed && !items.length ? (
              <EmptyState
                title="Clips could not load"
                description="Retry to retrieve your saved clips."
                action={
                  <Button
                    variant="outline"
                    onClick={() => setAttempt((value) => value + 1)}
                  >
                    <RefreshCw />
                    Retry
                  </Button>
                }
              />
            ) : !items.length ? (
              <EmptyState
                icon={Film}
                title={
                  status
                    ? "No clips with this status"
                    : "Your first clip starts above"
                }
                description={
                  status
                    ? "Try another status to see your saved clips."
                    : "Choose an image, import footage or start an AI clip."
                }
              />
            ) : (
              <div
                ref={rail}
                role="region"
                aria-label="Saved clips carousel"
                tabIndex={0}
                className="clip-carousel flex gap-3 overflow-x-auto pb-2"
                onScroll={updateEdges}
                onKeyDown={event=>{if(event.target!==event.currentTarget)return;if(event.key==='ArrowRight'||event.key==='ArrowLeft'){event.preventDefault();moveClipPage(event.key==='ArrowRight'?1:-1);}}}
                onPointerDown={(e) => {
                  if (
                    e.pointerType !== "mouse" ||
                    e.button !== 0 ||
                    (e.target as HTMLElement).closest("button,a,video[controls]")
                  )
                    return;
                  e.currentTarget.dataset.dragging='true';
                  drag.current = {
                    x: e.clientX,
                    scroll: e.currentTarget.scrollLeft,
                    moved: false,
                  };
                }}
                onPointerMove={(e) => {
                  const d = drag.current;
                  if (!d) return;
                  const delta = e.clientX - d.x;
                  if (Math.abs(delta) > 5) {
                    d.moved = true;
                    e.currentTarget.setPointerCapture(e.pointerId);
                    e.currentTarget.scrollLeft = d.scroll - delta;
                  }
                }}
                onPointerUp={(e) => {
                  if (e.currentTarget.hasPointerCapture(e.pointerId))
                    e.currentTarget.releasePointerCapture(e.pointerId);
                  const gesture=drag.current;
                  drag.current = null;
                  delete e.currentTarget.dataset.dragging;
                  if(gesture?.moved){e.preventDefault();moveClipPage(e.clientX<gesture.x?1:-1,gesture.scroll);}
                }}
                onPointerCancel={event => {
                  drag.current = null;delete event.currentTarget.dataset.dragging;
                }}
                onDragStart={(e) => e.preventDefault()}
              >
                {items.map((item, index) => (
                  <article
                    key={item.id}
                    className="clip-saved-card flex shrink-0 flex-col overflow-hidden rounded-xl border border-border bg-card"
                    style={{"--clip-ratio":clipListingAspect(item,previewRatios[item.id])??9/16,"--clip-card-span":clipListingSpan(clipListingAspect(item,previewRatios[item.id])??9/16)} as CSSProperties}
                  >
                    <div className="clip-saved-preview relative overflow-hidden bg-muted/20">
                      {item.storageKey ? (
                        <AuthenticatedMediaPreview
                          kind="video"
                          src={
                            item.clipExportReady
                              ? `/content/${item.id}/media?variant=render`
                              : item.cdnUrl || `/content/${item.id}/media`
                          }
                          alt={item.title || "Saved clip"}
                          onLoad={event=>{const video=event.currentTarget;if(video instanceof HTMLVideoElement&&video.videoWidth>0&&video.videoHeight>0){const ratio=video.videoWidth/video.videoHeight;setPreviewRatios(previous=>previous[item.id]===ratio?previous:{...previous,[item.id]:ratio});}}}
                          playable={fullPreview === item.id}
                          autoPlay={fullPreview === item.id}
                          previewLoopSeconds={
                            fullPreview !== item.id && playing ? 3 : undefined
                          }
                          showPlayBadge={false}
                          className={clipProjectAspect(item)&&!item.clipExportReady?"object-cover":"object-contain"}
                          wrapperClassName="h-full w-full"
                        />
                      ) : clipProjectStatus(item).tone === "processing" ? (
                        <Skeleton className="h-full w-full" />
                      ) : (
                        <EmptyState
                          title="No saved video yet"
                          description="Open the retained request to check its status."
                          className="h-full min-h-0"
                        />
                      )}
                      {item.storageKey && (
                        <Button
                          size="icon-sm"
                          variant="secondary"
                          className="absolute right-2 top-2 z-10"
                          aria-label={
                            fullPreview === item.id
                              ? "Close full clip preview"
                              : "Play full clip with controls"
                          }
                          title={
                            fullPreview === item.id
                              ? "Close preview"
                              : "Preview full clip"
                          }
                          onClick={() =>
                            setFullPreview((value) =>
                              value === item.id ? null : item.id,
                            )
                          }
                        >
                          {fullPreview === item.id ? (
                            <Pause size={14} />
                          ) : (
                            <Play size={14} />
                          )}
                        </Button>
                      )}
                      {index === 0 && (
                        <span className="pointer-events-none absolute left-2 top-2 rounded bg-black/60 px-2 py-1 text-xs text-white">
                          Last edited
                        </span>
                      )}
                    </div>
                    <div className="space-y-2 p-2.5">
                      <div className="min-w-0">
                        <h3
                          className="w-full min-w-0 truncate text-xs font-semibold"
                          title={item.title}
                        >
                          {item.title || "Untitled clip"}
                        </h3>
                      </div>
                      <ClipListingDetails item={item} ratio={previewRatios[item.id]}>
                        <Button
                          asChild
                          variant="ghost"
                          data-clip-action
                          className="!h-6 !min-h-6 shrink-0 px-1.5 text-[11px]"
                        >
                          <Link
                            to={clipProjectHref(item)}
                            aria-label={`Open ${item.title || "clip"}`}
                          >
                            Open
                            <ArrowRight className="h-3 w-3" />
                          </Link>
                        </Button>
                        {item.clipExportReady && (
                          <Button
                            variant="ghost"
                            data-clip-action
                            className="!h-6 !min-h-6 w-6 shrink-0 px-0"
                            aria-label={`Export ${item.title || "clip"} as MP4`}
                            title="Export MP4"
                            onClick={() =>
                              void exportSavedClip(item.id).catch((reason) =>
                                toast.error(
                                  reason instanceof Error
                                    ? reason.message
                                    : "Export could not complete.",
                                ),
                              )
                            }
                          >
                            <Download className="h-3.5 w-3.5" />
                          </Button>
                        )}
                      </ClipListingDetails>
                    </div>
                  </article>
                ))}
                {hasMore && (
                  <div
                    ref={sentinel}
                    className="flex w-24 shrink-0 items-center justify-center"
                    aria-live="polite"
                  >
                    {failed ? (
                      <Button
                        variant="outline"
                        onClick={() => setAttempt((v) => v + 1)}
                      >
                        Retry
                      </Button>
                    ) : loading ? (
                      <span className="text-xs text-muted-foreground">
                        Loading…
                      </span>
                    ) : (
                      <span className="sr-only">Load more clips</span>
                    )}
                  </div>
                )}
              </div>
            )}
          </section>
        </>
      )}
    </div>
  );
}

function ToolGraphic({ mode }: { mode: string }) {
  return (
    <div
      className={`clip-tool-graphic clip-tool-graphic-${mode}`}
      aria-hidden="true"
    >
      {mode === "animate" ? (
        <>
          <div className="tool-landscape">
            <span />
            <i />
          </div>
          <div className="tool-frame" />
          <span className="tool-motion-line" />
        </>
      ) : mode === "footage" ? (
        <>
          <div className="tool-timeline">
            <i />
            <i />
            <i />
            <i />
          </div>
          <div className="tool-wave" />
          <span className="tool-playhead" />
        </>
      ) : (
        <>
          <div className="tool-ai-orbit" />
          <Sparkles className="tool-spark" />
          <span className="tool-particle p1" />
          <span className="tool-particle p2" />
          <span className="tool-particle p3" />
        </>
      )}
    </div>
  );
}
