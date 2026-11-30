import { Children, isValidElement, type ReactNode } from "react";
import {
  Select,
  SelectTrigger,
  SelectValue,
  SelectContent,
  SelectItem,
} from "@/components/ui/select";
import { useEffect, useMemo, useState } from "react";
import { KeyRound, Trash2, Loader2 } from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { ImageOverlayLibrary } from "./ImageOverlayLibrary";
import { contentApi, type ContentDto } from "@/services/apiClient";
import {
  evaluateMotionGraphAtFrame,
  frameIndexForCompositionTime,
} from "@/lib/storyCore/contracts/motion-evaluate";
import type { ClipImageOverlay } from "@/lib/storyCore/contracts/clip-overlays";
import type {
  AdAnimatableProperty,
  AdMotionEasing,
} from "../AdStudio/lib/motionTypes";

interface Props {
  embedded?: boolean;
  expanded?: boolean;
  layers: ClipImageOverlay[];
  durationMs: number;
  playheadMs: number;
  disabled?: boolean;
  onChange: (layers: ClipImageOverlay[]) => void;
}
const inputClass =
  "min-h-11 min-w-0 max-w-full w-full rounded border border-white/10 bg-background px-2 text-xs text-foreground [&>option]:bg-background";
export function ClipImageOverlayInspector({
  embedded,
  expanded,
  layers,
  durationMs,
  playheadMs,
  disabled,
  onChange,
}: Props) {
  const [open, setOpen] = useState(false),
    [images, setImages] = useState<ContentDto[]>([]);
  const [active, setActive] = useState(""),
    [property, setProperty] = useState<AdAnimatableProperty>("x");
  const selected = layers.find((l) => l.id === active) ?? layers[0];
  const patch = (next: Partial<ClipImageOverlay>) => {
    if (selected)
      onChange(
        layers.map((l) => (l.id === selected.id ? { ...l, ...next } : l)),
      );
  };
  const animation = selected?.animations.find((a) => a.property === property);
  const replaceKeys = (keys: NonNullable<typeof animation>["keyframes"]) => {
    if (!selected) return;
    patch({
      animations: [
        ...selected.animations.filter((a) => a.property !== property),
        { property, easing: animation?.easing ?? "easeOut", keyframes: keys },
      ],
    });
  };
  const content=(
      <fieldset disabled={disabled} className="mt-3 space-y-3">
        {(embedded?expanded:open)&&<ImageOverlayLibrary disabled={disabled||layers.length>=4} onChoose={content=>{
          if(disabled||layers.length>=4)return;
          const layer:ClipImageOverlay={id:crypto.randomUUID(),contentId:content.id,sourceStorageKey:content.storageKey,startMs:0,endMs:durationMs,x:50,y:50,widthPct:25,rotation:0,opacity:1,animations:[]};
          setImages(previous=>[...new Map([...previous,content].map(image=>[image.id,image])).values()]);
          onChange([...layers,layer]);setActive(layer.id);
        }}/>}
        {selected ? (
          <>
            <div className="flex items-center gap-2">
              <OverlaySelect
                aria-label="Selected image overlay"
                className={`${inputClass} flex-1`}
                value={selected.id}
                onChange={(e) => setActive(e.target.value)}
              >
                {layers.map((l, i) => (
                  <option key={l.id} value={l.id}>
                    Overlay {i + 1} ·{" "}
                    {images.find((image) => image.id === l.contentId)?.title ??
                      "Saved image"}
                  </option>
                ))}
              </OverlaySelect>
              <Button
                aria-label="Remove image overlay"
                variant="ghost"
                size="icon"
                className="min-h-11 min-w-11 text-rose-300"
                disabled={disabled}
                onClick={() =>
                  onChange(layers.filter((l) => l.id !== selected.id))
                }
              >
                <Trash2 size={13} />
              </Button>
            </div>
            <div className="grid grid-cols-2 gap-2">
              {(
                [
                  { key: "x", label: "X (%)", min: 0, max: 100, step: 1 },
                  { key: "y", label: "Y (%)", min: 0, max: 100, step: 1 },
                  {
                    key: "widthPct",
                    label: "Width (%)",
                    min: 1,
                    max: 80,
                    step: 1,
                  },
                  {
                    key: "rotation",
                    label: "Rotation (°)",
                    min: -180,
                    max: 180,
                    step: 1,
                  },
                  {
                    key: "opacity",
                    label: "Opacity",
                    min: 0,
                    max: 1,
                    step: 0.05,
                  },
                  {
                    key: "startMs",
                    label: "Start (ms)",
                    min: 0,
                    max: durationMs,
                    step: 33.333,
                  },
                  {
                    key: "endMs",
                    label: "End (ms)",
                    min: 0,
                    max: durationMs,
                    step: 33.333,
                  },
                ] as const
              ).map((control) => (
                <label
                  key={control.key}
                  className="text-xs text-muted-foreground"
                >
                  {control.label}
                  <input
                    aria-label={`Overlay ${control.label}`}
                    disabled={disabled}
                    type="number"
                    className={`${inputClass} mt-1`}
                    min={control.min}
                    max={control.max}
                    step={control.step}
                    value={Number(selected[control.key].toFixed(3))}
                    onChange={(e) =>
                      patch({ [control.key]: Number(e.target.value) })
                    }
                  />
                </label>
              ))}
            </div>
            <div className="flex flex-wrap items-end gap-2 border-t border-white/5 pt-3">
              <label className="text-xs text-muted-foreground">
                Animate
                <OverlaySelect
                  aria-label="Overlay animated property"
                  className={`${inputClass} mt-1`}
                  value={property}
                  onChange={(e) =>
                    setProperty(e.target.value as AdAnimatableProperty)
                  }
                >
                  {[
                    ["x", "Horizontal position"],
                    ["y", "Vertical position"],
                    ["scaleX", "Scale"],
                    ["rotation", "Rotation"],
                    ["opacity", "Opacity"],
                  ].map(([key, label]) => (
                    <option key={key} value={key}>
                      {label}
                    </option>
                  ))}
                </OverlaySelect>
              </label>
              <label className="text-xs text-muted-foreground">
                Easing
                <OverlaySelect
                  aria-label="Overlay easing"
                  className={`${inputClass} mt-1`}
                  value={animation?.easing ?? "easeOut"}
                  onChange={(e) =>
                    patch({
                      animations: [
                        ...selected.animations.filter(
                          (a) => a.property !== property,
                        ),
                        {
                          property,
                          easing: e.target.value as AdMotionEasing,
                          keyframes: animation?.keyframes ?? [],
                        },
                      ],
                    })
                  }
                >
                  {["linear", "easeIn", "easeOut", "easeInOut"].map((ease) => (
                    <option key={ease} value={ease}>
                      {ease.replace(/([A-Z])/g, " $1")}
                    </option>
                  ))}
                </OverlaySelect>
              </label>
              <Button
                size="sm"
                variant="outline"
                className="min-h-11 text-xs"
                disabled={disabled || (animation?.keyframes.length ?? 0) >= 20}
                onClick={() => {
                  const timeMs =
                    (Math.round(
                      (Math.max(
                        0,
                        Math.min(
                          selected.endMs - selected.startMs,
                          playheadMs - selected.startMs,
                        ),
                      ) *
                        30) /
                        1000,
                    ) *
                      1000) /
                    30;
                  const value =
                    property === "scaleX"
                      ? 1
                      : property === "x"
                        ? selected.x
                        : property === "y"
                          ? selected.y
                          : property === "rotation"
                            ? selected.rotation
                            : selected.opacity;
                  replaceKeys(
                    [
                      ...(animation?.keyframes ?? []).filter(
                        (k) => Math.abs(k.timeMs - timeMs) > 1,
                      ),
                      { timeMs, value },
                    ].sort((a, b) => a.timeMs - b.timeMs),
                  );
                }}
              >
                <KeyRound size={12} className="mr-1" />
                Keyframe at playhead
              </Button>
            </div>
            {animation?.keyframes.map((key, index) => (
              <div key={index} className="grid grid-cols-[1fr_1fr_44px] gap-2">
                <label className="text-xs text-muted-foreground">
                  Relative time (ms)
                  <input
                    aria-label={`Keyframe ${index + 1} time`}
                    type="number"
                    className={inputClass}
                    value={Number(key.timeMs.toFixed(3))}
                    onChange={(e) =>
                      replaceKeys(
                        animation.keyframes
                          .map((k, i) =>
                            i === index
                              ? { ...k, timeMs: Number(e.target.value) }
                              : k,
                          )
                          .sort((a, b) => a.timeMs - b.timeMs),
                      )
                    }
                  />
                </label>
                <label className="text-xs text-muted-foreground">
                  Value
                  <input
                    aria-label={`Keyframe ${index + 1} value`}
                    type="number"
                    step="0.05"
                    className={inputClass}
                    value={key.value}
                    onChange={(e) =>
                      replaceKeys(
                        animation.keyframes.map((k, i) =>
                          i === index
                            ? { ...k, value: Number(e.target.value) }
                            : k,
                        ),
                      )
                    }
                  />
                </label>
                <Button
                  aria-label={`Delete keyframe ${index + 1}`}
                  variant="ghost"
                  size="icon"
                  className="mt-auto min-h-11 min-w-11"
                  onClick={() =>
                    replaceKeys(
                      animation.keyframes.filter((_, i) => i !== index),
                    )
                  }
                >
                  <Trash2 size={12} />
                </Button>
              </div>
            ))}
            <p className="text-xs text-muted-foreground">
              Save the version, then render Final Preview to inspect the image,
              motion and copy together.
            </p>
          </>
        ) : null}
      </fieldset>
  );
  return embedded?content:(<details open={open} onToggle={event=>setOpen(event.currentTarget.open)} className="rounded-lg border border-white/10 bg-white/[0.025] p-3"><summary className="cursor-pointer text-xs font-semibold">Image, logo &amp; motion overlays <span className="ml-2 text-xs font-normal text-muted-foreground">{layers.length} / 4</span></summary>{content}</details>);
}

export function ClipImageOverlayPreview({
  contentId,
  layers,
  timeMs,
  durationMs,
}: {
  contentId: string;
  layers: ClipImageOverlay[];
  timeMs: number;
  durationMs: number;
}) {
  const [urls, setUrls] = useState<Record<string, string>>({}),
    [failed, setFailed] = useState(false);
  const signature = layers
    .map((l) => `${l.id}:${l.contentId}:${l.sourceStorageKey ?? ""}`)
    .join("|");
  useEffect(() => {
    let cancelled = false;
    setUrls({});
    setFailed(false);
    if (signature)
      void contentApi
        .getClipOverlayReferences(contentId, layers)
        .then((result) => {
          if (!cancelled)
            setUrls(Object.fromEntries(result.map((ref) => [ref.id, ref.url])));
        })
        .catch(() => {
          if (!cancelled) setFailed(true);
        });
    return () => {
      cancelled = true;
    };
  }, [contentId, signature]);
  const states = useMemo(
    () =>
      evaluateMotionGraphAtFrame(
        {
          canvas: { fps: 30, durationMs },
          layers: layers.map((layer) => ({
            ...layer,
            startMs: layer.startMs,
            endMs: layer.endMs,
          })),
        },
        frameIndexForCompositionTime(timeMs, 30),
      ),
    [layers, timeMs, durationMs],
  );
  return (
    <div
      className="pointer-events-none absolute inset-0 z-[8] overflow-hidden"
      aria-label="Image overlays"
    >
      {failed ? (
        <span
          role="alert"
          className="absolute bottom-2 left-2 rounded border border-rose-400/30 bg-black/80 px-2 py-1 text-xs text-rose-200"
        >
          A saved image reference is unavailable. Re-select it before rendering.
        </span>
      ) : (
        layers.map((layer) => {
          const state = states.get(layer.id);
          if (!state?.active) return null;
          const src = urls[layer.id];
          return (
            <div
              key={layer.id}
              className="absolute"
              style={{
                left: `${state.x}%`,
                top: `${state.y}%`,
                width: `${layer.widthPct}%`,
                opacity: state.opacity,
                transform: `translate(-50%, -50%) rotate(${state.rotation}deg) scale(${state.scaleX})`,
                transformOrigin: "center",
              }}
            >
              {src ? (
                <img
                  src={src}
                  alt=""
                  className="h-auto w-full"
                  onError={() => {
                    setFailed(true);
                    toast.error("Image overlay preview is unavailable.");
                  }}
                />
              ) : (
                <div className="flex aspect-square items-center justify-center rounded bg-white/5">
                  <Loader2
                    size={14}
                    className="animate-spin text-muted-foreground"
                  />
                </div>
              )}
            </div>
          );
        })
      )}
    </div>
  );
}

function OverlaySelect({
  children,
  value,
  onChange,
  disabled,
  className,
  "aria-label": label,
}: {
  children: ReactNode;
  value: string;
  onChange: (event: { target: { value: string } }) => void;
  disabled?: boolean;
  className?: string;
  "aria-label"?: string;
}) {
  const options = Children.toArray(children).filter(
    isValidElement<{ value: string; children: ReactNode }>,
  );
  return (
    <Select
      value={value}
      disabled={disabled}
      onValueChange={(next) => {
        if (typeof next === "string") onChange({ target: { value: next } });
      }}
    >
      <SelectTrigger aria-label={label} className={className}>
        <SelectValue
          className="min-w-0 truncate"
          placeholder={
            options.find((option) => option.props.value === "")?.props
              .children ?? "Choose an option…"
          }
        >
          {options.find((option) => option.props.value === value)?.props
            .children ?? "Choose an option…"}
        </SelectValue>
      </SelectTrigger>
      <SelectContent
        align="start"
        alignItemWithTrigger={false}
        className="max-w-[calc(100vw-2rem)] overflow-x-hidden"
      >
        {options.map((option) => (
          <SelectItem
            key={option.props.value}
            value={option.props.value}
            className="min-w-0 max-w-full [&>span]:min-w-0 [&>span]:shrink [&>span]:whitespace-normal"
          >
            <span className="block min-w-0 break-words text-xs">
              {option.props.children}
            </span>
          </SelectItem>
        ))}
      </SelectContent>
    </Select>
  );
}
