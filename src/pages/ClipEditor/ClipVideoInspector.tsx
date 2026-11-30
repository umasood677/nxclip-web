import {
  DEFAULT_CLIP_VIDEO,
  type ClipVideoSettings,
} from "@/lib/storyCore/contracts/clip-video";
import { Button } from "@/components/ui/button";
interface Props {
  embedded?: boolean;
  value: ClipVideoSettings;
  disabled?: boolean;
  onChange: (value: ClipVideoSettings) => void;
}
export function ClipVideoInspector({ value, disabled, onChange, embedded }: Props) {
  const content=(<>
      <fieldset disabled={disabled} className="mt-3 grid grid-cols-2 gap-3">
        {(
          [
            {
              key: "speed",
              label: "Speed",
              min: 0.25,
              max: 4,
              step: 0.25,
              suffix: "×",
            },
            {
              key: "zoom",
              label: "Zoom",
              min: 1,
              max: 4,
              step: 0.05,
              suffix: "×",
            },
            {
              key: "panX",
              label: "Horizontal framing",
              min: -1,
              max: 1,
              step: 0.05,
              suffix: "",
            },
            {
              key: "panY",
              label: "Vertical framing",
              min: -1,
              max: 1,
              step: 0.05,
              suffix: "",
            },
            {
              key: "rotation",
              label: "Rotation",
              min: -180,
              max: 180,
              step: 1,
              suffix: "°",
            },
            {
              key: "brightness",
              label: "Brightness",
              min: 0,
              max: 2,
              step: 0.05,
              suffix: "",
            },
            {
              key: "saturate",
              label: "Saturation",
              min: 0,
              max: 3,
              step: 0.05,
              suffix: "",
            },
            {
              key: "contrast",
              label: "Contrast",
              min: 0,
              max: 2,
              step: 0.05,
              suffix: "",
            },
          ] as const
        ).map((control) => (
          <label key={control.key} className="text-xs text-muted-foreground">
            <span className="flex justify-between gap-2">
              {control.label}
              <span className="font-mono text-foreground">
                {value[control.key].toFixed(control.key === "rotation" ? 0 : 2)}
                {control.suffix}
              </span>
            </span>
            <input
              aria-label={control.label}
              disabled={disabled}
              className="mt-2 min-h-11 w-full accent-primary"
              type="range"
              min={control.min}
              max={control.max}
              step={control.step}
              value={value[control.key]}
              onChange={(e) =>
                onChange({ ...value, [control.key]: Number(e.target.value) })
              }
            />
          </label>
        ))}
      </fieldset>
      <div className="mt-3 flex flex-wrap items-center gap-3">
        <Button
          disabled={disabled}
          type="button"
          variant="ghost"
          size="sm"
          className="min-h-11 text-xs"
          onClick={() => onChange({ ...DEFAULT_CLIP_VIDEO })}
        >
          Reset picture & speed
        </Button>
        <p className="text-xs text-muted-foreground">
          Changing speed changes output duration. Review text and sound timing
          before export.
        </p>
      </div>
  </>);
  return embedded?content:(<details className="rounded-lg border border-white/10 bg-white/[0.025] p-3"><summary className="cursor-pointer text-xs font-semibold">Transform, speed &amp; color</summary>{content}</details>);
}
