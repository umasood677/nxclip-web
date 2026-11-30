import {AnalysisPrerequisiteNotice} from './AnalysisPrerequisiteNotice';
import type {AnalysisPrerequisiteReason} from './analysisPrerequisite';
import {sequenceReviewLabels} from './sequenceReviewRanges';
import type {PreviewSequenceSource} from './sequencePreview';
import type {ClipJoin} from '@/lib/storyCore/contracts/clip-transitions';
import { useEffect, useState } from "react";
import { BrainCircuit, LoaderCircle, Info } from "lucide-react";
import { contentApi } from "@/services/apiClient";
import { EditorTooltip } from "./EditorTooltip";
import { Button } from "@/components/ui/button";
export type SequenceCoachAdvice = Awaited<
  ReturnType<typeof contentApi.analyzeClipCoach>
>;

/** Recommendations use the assembled render. Applying single-source AI cuts
 * would replace the manual sequence, so edits remain explicit timeline actions. */
export function ClipSequenceCoach({
  contentId,
  context,
  onContext,
  durationSec,
  disabled,
  beforeAnalyze,
  onBusyChange,
  initial,
  onAnalyzed,
  sources=[],joins=[],speed=1,onSeekTime,analysisBlocked=null,onPrepareAnalysis,prepareAnalysisLabel,
}: {
  analysisBlocked?:AnalysisPrerequisiteReason;onPrepareAnalysis?:()=>void;prepareAnalysisLabel?:string;
  sources?:Array<PreviewSequenceSource&{label?:string}>;joins?:ClipJoin[];speed?:number;onSeekTime?:(seconds:number)=>void;
  contentId: string;
  context: string;
  onContext: (value: string) => void;
  durationSec: number;
  disabled?: boolean;
  beforeAnalyze: () => Promise<void>;
  onBusyChange: (busy: boolean) => void;
  initial?: SequenceCoachAdvice | null;
  onAnalyzed: (advice: SequenceCoachAdvice) => void;
}) {
  const [busy, setBusy] = useState(false),
    [error, setError] = useState("");
  useEffect(() => () => onBusyChange(false), [onBusyChange]);
  async function analyze() {
    if (busy || disabled || analysisBlocked) return;
    setBusy(true);
    onBusyChange(true);
    setError("");
    try {
      await beforeAnalyze();
      onAnalyzed(
        await contentApi.analyzeClipCoach(contentId, {
          creatorContext: context || undefined,
          durationSec,
          mode: "professional",
        }),
      );
    } catch (reason) {
      setError(
        reason instanceof Error
          ? reason.message
          : "The timeline could not be analyzed.",
      );
    } finally {
      setBusy(false);
      onBusyChange(false);
    }
  }
  return (
    <section
      aria-label="Timeline Coach"
      className="clip-sequence-coach space-y-2 rounded-xl border border-border bg-card p-3"
    >
      <h2 className="!m-0 flex items-center gap-2 text-sm font-semibold !leading-5">
        <BrainCircuit className="h-4 w-4 text-primary" />
        Clip Coach
        {sources.length>1&&<span className="ml-auto text-[10px] font-normal text-muted-foreground">{sources.length} clips</span>}
        <EditorTooltip content="Render your latest changes first. Coach reviews the full sequence, including pacing, joins and audio. Suggested times refer to the whole timeline; you choose what to change."><button type="button" aria-label="How timeline analysis works" className="ml-auto inline-flex !h-5 !min-h-5 !w-5 items-center justify-center !p-0 text-muted-foreground"><Info size={14}/></button></EditorTooltip>
      </h2>
      <label className="flex flex-col gap-1.5 pt-0.5 text-xs">
        <span className="pl-1.5 text-xs font-medium">Creative context</span>
        <textarea
          value={context}
          maxLength={500}
          disabled={disabled || busy}
          onChange={(event) => onContext(event.target.value)}
          placeholder="Describe the audience, purpose or tone."
          className="min-h-20 w-full resize-y rounded-lg border border-input bg-background p-2.5 text-xs"
        />
      </label>
      <Button
        variant="brand-gradient"
        className="min-h-11 w-full"
        disabled={disabled || busy || Boolean(analysisBlocked)}
        onClick={() => void analyze()}
      >
        {busy && (
          <LoaderCircle className="h-4 w-4 animate-spin motion-reduce:animate-none" />
        )}
        {busy ? "Reviewing timeline…" : "Analyze timeline"}
      </Button>
      <AnalysisPrerequisiteNotice reason={analysisBlocked} onAction={onPrepareAnalysis} renderActionLabel={prepareAnalysisLabel}/>
      {error && (
        <p role="alert" className="text-sm text-destructive">
          {error}
        </p>
      )}
      {initial && (
        <div className="clip-coach-advice space-y-2 text-xs leading-relaxed">
          <p>{initial.creativeBrief.summary}</p>
          {initial.editPlan.segments.length>0&&<div className="space-y-1">{initial.editPlan.segments.map((segment,index)=>{const labels=sequenceReviewLabels(sources,joins,segment.start,segment.end,speed);const time=(seconds:number)=>`${Math.floor(seconds/60)}:${String(Math.floor(seconds%60)).padStart(2,'0')}`;return <button type="button" key={index} disabled={!onSeekTime||disabled} onClick={()=>onSeekTime?.(segment.start)} title={`${time(segment.start)}–${time(segment.end)}: ${labels.join(', ')}. ${segment.purpose}`} className="flex !min-h-0 w-full items-start gap-2 rounded-md border border-border bg-background/30 px-2 py-1.5 text-left hover:border-primary/40"><span className="shrink-0 text-[11px] tabular-nums text-primary">{time(segment.start)}–{time(segment.end)}</span><span className="min-w-0 flex-1"><span className="block truncate text-[11px] font-medium">{labels.join(', ')||'Timeline'}</span><span className="block text-[11px] text-muted-foreground">{segment.purpose}</span></span></button>;})}</div>}
          <ul className="list-disc space-y-1 pl-4">
            {initial.editPlan.recommendations.map((recommendation, index) => (
              <li key={index}>{recommendation}</li>
            ))}
          </ul>
        </div>
      )}
    </section>
  );
}
