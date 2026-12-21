import React, { useEffect, useRef, useState } from "react";
import { Play } from "lucide-react";
import { cn } from "../lib/utils";
import { resolveContentKind } from "../lib/contentKind";
import { buildGatewayProxyUrl } from "../lib/authenticatedMediaUrl";
import {
  AuthenticatedImage,
  type AuthenticatedImageProps,
} from "./AuthenticatedImage";
import { MediaTileLoadingPlaceholder } from "./MediaTileLoadingPlaceholder";
import { getAccessToken } from "../services/auth/authService";

const TOKEN_WAIT_ATTEMPTS = 12;
const TOKEN_WAIT_INTERVAL_MS = 250;
const DEFAULT_VIDEO_TIMEOUT_MS = 15000;

export type AuthenticatedMediaPreviewProps = Omit<
  AuthenticatedImageProps,
  "src" | "onLoad" | "onError" | "onClick"
> & {
  src: string;
  /** When auto, uses resolveContentKind(item) — clips render as video, not img. */
  kind?: "auto" | "image" | "video";
  item?: Parameters<typeof resolveContentKind>[0];
  onLoad?: React.ReactEventHandler<HTMLImageElement | HTMLVideoElement>;
  onError?: React.ReactEventHandler<HTMLImageElement | HTMLVideoElement>;
  onClick?: React.MouseEventHandler<HTMLImageElement | HTMLDivElement>;
  showPlayBadge?: boolean;
  /** Smaller shimmer for list-row thumbnails */
  loadingCompact?: boolean;
  /**
   * When true, click toggles play/pause (detail / fullscreen).
   * Tile thumbs stay non-interactive (default false).
   */
  playable?: boolean;
  /** Start muted playback when media is ready (detail page). */
  autoPlay?: boolean;
  /** Muted, visibility-aware tile loop; never enables native controls or audio. */
  previewLoopSeconds?: number;
  /** Allows a gallery to keep its paused/loading play affordance visible. */
  onPlaybackChange?: (playing: boolean) => void;
};

export function useGatewayMediaUrl(
  src: string,
  enabled: boolean,
): {
  url?: string;
  waiting: boolean;
} {
  const [url, setUrl] = useState<string | undefined>();
  const [waiting, setWaiting] = useState(enabled);

  useEffect(() => {
    if (!enabled || !src) {
      setUrl(undefined);
      setWaiting(false);
      return;
    }

    let cancelled = false;
    let tokenWaits = 0;

    const resolve = () => {
      if (cancelled) return;
      const token = getAccessToken();
      if (!token && tokenWaits < TOKEN_WAIT_ATTEMPTS) {
        tokenWaits += 1;
        window.setTimeout(resolve, TOKEN_WAIT_INTERVAL_MS);
        return;
      }
      setUrl(buildGatewayProxyUrl(src));
      setWaiting(false);
    };

    setWaiting(true);
    resolve();
    return () => {
      cancelled = true;
    };
  }, [src, enabled]);

  return { url, waiting };
}

function AuthenticatedVideoPreview({
  src,
  className,
  wrapperClassName,
  alt,
  priority,
  loadTimeoutMs = DEFAULT_VIDEO_TIMEOUT_MS,
  onClick,
  onLoad,
  onError,
  showPlayBadge = true,
  loadingCompact = false,
  playable = false,
  autoPlay = false,
  previewLoopSeconds,
  onPlaybackChange,
}: AuthenticatedMediaPreviewProps) {
  const wrapperRef = useRef<HTMLDivElement>(null);
  const videoRef = useRef<HTMLVideoElement>(null);
  const [loaded, setLoaded] = useState(false);
  const [failed, setFailed] = useState(false);
  const [retryCount, setRetryCount] = useState(0);
  const [isPlaying, setIsPlaying] = useState(false);
  const autoPlayAttemptedRef = useRef(false);
  const { url, waiting } = useGatewayMediaUrl(src, !failed);
  useEffect(() => { onPlaybackChange?.(isPlaying); }, [isPlaying, onPlaybackChange]);
  const resolvedUrl = url
    ? retryCount > 0
      ? buildGatewayProxyUrl(src, retryCount)
      : url
    : undefined;

  useEffect(() => {
    setLoaded(false);
    setFailed(false);
    setRetryCount(0);
    setIsPlaying(false);
    autoPlayAttemptedRef.current = false;
  }, [src]);

  useEffect(() => {
    if (!resolvedUrl || loaded || failed || loadTimeoutMs <= 0) return;
    const timer = window.setTimeout(() => {
      if (retryCount < 1) {
        setRetryCount(1);
        return;
      }
      setFailed(true);
      onError?.({} as React.SyntheticEvent<HTMLVideoElement, Event>);
    }, loadTimeoutMs);
    return () => window.clearTimeout(timer);
  }, [resolvedUrl, loaded, failed, loadTimeoutMs, retryCount, onError]);

  const handleLoaded = (e: React.SyntheticEvent<HTMLVideoElement, Event>) => {
    const el = e.currentTarget;
    // Keep frame 0 for autoplay; otherwise nudge for a clearer poster still.
    if (!autoPlay && !previewLoopSeconds) {
      try {
        if (el.readyState >= 1 && el.duration > 0.15) {
          el.currentTime = Math.min(0.12, el.duration * 0.05);
        }
      } catch {
        /* seek for poster frame — best effort */
      }
    }
    setLoaded(true);
    onLoad?.(e);
  };

  useEffect(() => {
    if (!autoPlay) autoPlayAttemptedRef.current = false;
    if (
      !autoPlay ||
      !playable ||
      !loaded ||
      failed ||
      autoPlayAttemptedRef.current
    )
      return;
    const el = videoRef.current;
    if (!el) return;
    autoPlayAttemptedRef.current = true;
    el.muted = true;
    void el
      .play()
      .then(() => setIsPlaying(true))
      .catch(() => {
        /* browser blocked autoplay — user can tap */
      });
  }, [autoPlay, playable, loaded, failed]);

  useEffect(() => {
    const video = videoRef.current,
      wrapper = wrapperRef.current;
    if (!previewLoopSeconds || !loaded || failed || !video || !wrapper) return;
    const motion = window.matchMedia("(prefers-reduced-motion: reduce)");
    let visible = false,
      frame = 0,
      disposed = false,
      generation = 0;
    const tick = () => {
      if (disposed || video.paused) return;
      if (
        video.currentTime >=
        Math.min(previewLoopSeconds, video.duration || previewLoopSeconds)
      )
        video.currentTime = 0;
      frame = requestAnimationFrame(tick);
    };
    const sync = () => {
      cancelAnimationFrame(frame);
      const current = ++generation;
      if (visible && !document.hidden && !motion.matches) {
        video.muted = true;
        void video
          .play()
          .then(() => {
            if (
              disposed ||
              current !== generation ||
              !visible ||
              document.hidden ||
              motion.matches
            ) {
              if (disposed || !visible || document.hidden || motion.matches)
                video.pause();
            } else frame = requestAnimationFrame(tick);
          })
          .catch(() => {});
      } else video.pause();
    };
    const observer = new IntersectionObserver(
      ([entry]) => {
        visible = entry.isIntersecting;
        sync();
      },
      { threshold: 0.25 },
    );
    observer.observe(wrapper);
    motion.addEventListener("change", sync);
    document.addEventListener("visibilitychange", sync);
    video.addEventListener("ended", sync);
    return () => {
      disposed = true;
      observer.disconnect();
      cancelAnimationFrame(frame);
      video.pause();
      motion.removeEventListener("change", sync);
      document.removeEventListener("visibilitychange", sync);
      video.removeEventListener("ended", sync);
    };
  }, [previewLoopSeconds, loaded, failed, resolvedUrl]);

  const togglePlayback = async () => {
    const el = videoRef.current;
    if (!el || !playable) return;
    try {
      if (el.paused) {
        el.muted = false;
        await el.play();
        setIsPlaying(true);
      } else {
        el.pause();
        setIsPlaying(false);
      }
    } catch {
      try {
        el.muted = true;
        await el.play();
        setIsPlaying(true);
      } catch {
        /* autoplay / gesture blocked */
      }
    }
  };

  return (
    <div
      ref={wrapperRef}
      className={cn(
        "relative overflow-hidden",
        playable && loaded && !failed ? "cursor-pointer" : null,
        wrapperClassName,
      )}
      onClick={(e) => {
        onClick?.(e);
        if (!playable || !loaded || failed) return;
        // While playing, native controls own interaction; first tap starts / unmutes.
        if (isPlaying) return;
        e.stopPropagation();
        void togglePlayback();
      }}
    >
      {waiting || (!loaded && !failed) ? (
        <MediaTileLoadingPlaceholder compact={loadingCompact} />
      ) : null}
      {resolvedUrl && !failed ? (
        <video
          ref={videoRef}
          key={resolvedUrl}
          src={resolvedUrl}
          className={cn(
            "h-full w-full object-cover transition-opacity duration-500",
            !loaded ? "opacity-0" : "opacity-100",
            className,
          )}
          muted
          playsInline
          autoPlay={!!previewLoopSeconds || autoPlay && playable}
          loop={!!previewLoopSeconds}
          controls={!previewLoopSeconds && playable && (autoPlay || isPlaying)}
          preload={priority || autoPlay || previewLoopSeconds ? "auto" : "metadata"}
          aria-label={alt}
          onLoadedMetadata={event=>{const video=event.currentTarget;if(!autoPlay&&!previewLoopSeconds&&video.duration>0.15){try{video.currentTime=Math.min(0.12,video.duration*0.05);}catch{/* First-frame decode is best effort. */}}}}
          onLoadedData={handleLoaded}
          onPlay={() => setIsPlaying(true)}
          onPause={() => setIsPlaying(false)}
          onEnded={() => setIsPlaying(false)}
          onError={(e) => {
            if (retryCount < 1) {
              setRetryCount(1);
              return;
            }
            setFailed(true);
            onError?.(e);
          }}
        />
      ) : null}
      {showPlayBadge && loaded && !failed && !isPlaying ? (
        <div
          className={cn(
            "absolute inset-0 flex items-center justify-center",
            "pointer-events-none",
          )}
        >
          <div
            className={cn(
              "flex items-center justify-center rounded-full bg-black/55 text-white backdrop-blur-sm border border-white/20 shadow-lg",
              loadingCompact ? "h-6 w-6" : "h-12 w-12",
            )}
          >
            <Play
              size={loadingCompact ? 11 : 22}
              className="ml-px fill-white"
            />
          </div>
        </div>
      ) : null}
      {waiting && !resolvedUrl ? (
        <span className="sr-only">Loading clip preview</span>
      ) : null}
    </div>
  );
}

/** Image or clip video preview for library / feed tiles. */
export function AuthenticatedMediaPreview({
  kind = "auto",
  item,
  showPlayBadge,
  loadingCompact,
  playable,
  autoPlay,
  previewLoopSeconds,
  onPlaybackChange,
  ...props
}: AuthenticatedMediaPreviewProps) {
  const resolvedKind =
    kind === "auto"
      ? item && resolveContentKind(item) === "clip"
        ? "video"
        : "image"
      : kind;

  if (resolvedKind === "video") {
    return (
      <AuthenticatedVideoPreview
        {...props}
        loadingCompact={loadingCompact}
        showPlayBadge={showPlayBadge ?? true}
        playable={playable}
        autoPlay={autoPlay}
        previewLoopSeconds={previewLoopSeconds}
        onPlaybackChange={onPlaybackChange}
      />
    );
  }

  return (
    <AuthenticatedImage
      {...props}
      loadingCompact={loadingCompact}
      onLoad={props.onLoad as AuthenticatedImageProps["onLoad"]}
    />
  );
}
