import {useEffect,useRef,useState} from 'react';
import {Check,Info,LoaderCircle,Music2,ScanLine,WandSparkles,X} from 'lucide-react';
import {buildGatewayProxyUrl} from '@/lib/authenticatedMediaUrl';
import {clipTransitionPlan} from '@/lib/storyCore/contracts/clip-transitions';
import type {TransitionOptions} from '@/lib/storyCore/contracts/transition-catalog';
import {assessBeatAlignment,musicEvidenceKey} from './beatAlignmentFeedback';
import {automaticallyAlignBeats,automaticallyMatchJoins,combineAssistanceResults,sequenceDurationMs,type AssistanceChange,type JoinMatch} from './automaticTransitionAssistance';
import {EditorTooltip} from './EditorTooltip';
import type {ManualTimeline} from './manualTimeline';
import {detectAudioBeats,matchFrameScore,motionMatchScore,splitAtMeasuredBeat,trackRegion,type BeatCandidate} from './transitionEvidence';
import {decodeBeatAudio,sampleTransitionFrames} from './transitionMediaEvidence';

interface Props {
 automaticRequest?:string;protectedEndMs?:number;onPlayResult?:()=>void;
 projectId?:string;state:ManualTimeline;selected:number;speed:number;bounds:Record<string,number>;
 musicUrl?:string;musicTiming?:{startMs:number;endMs?:number};disabled?:boolean;draftPending?:boolean;
 onCommit:(next:ManualTimeline,alignedAfterIndex?:number)=>void;
 onSeek:(ms:number)=>void;onReviewJoin:(index:number)=>void;onMask:(options:TransitionOptions)=>void;
}
const action='inline-flex items-center gap-1 rounded-md border border-white/10 px-2 py-1.5 disabled:opacity-40';
const autoAction='inline-flex items-center gap-1 rounded-md border border-primary/30 bg-primary/10 px-2 py-1.5 text-primary disabled:opacity-40';

export function TransitionAssistance({automaticRequest,protectedEndMs=0,onPlayResult,projectId,state,selected,speed,bounds,musicUrl,musicTiming,disabled,draftPending,onCommit,onSeek,onReviewJoin,onMask}:Props){
 const [busy,setBusy]=useState(''),[message,setMessage]=useState(''),[alignmentMessage,setAlignmentMessage]=useState('');
 const [beats,setBeats]=useState<BeatCandidate[]>([]),[match,setMatch]=useState<JoinMatch[]>([]);
 const [consent,setConsent]=useState(false),[trackingConsent,setTrackingConsent]=useState(false);
 const [track,setTrack]=useState<TransitionOptions['maskTrack']>(),[maskPreview,setMaskPreview]=useState<string>();
 const [seed,setSeed]=useState({x:.5,y:.5,size:.5});
 const [autoReport,setAutoReport]=useState<{signature:string;mode:string;changes:AssistanceChange[];before:ManualTimeline;kept:boolean}>();
 const [autoProgress,setAutoProgress]=useState('');
 const detailsRef=useRef<HTMLDetailsElement|null>(null);
 const abort=useRef<AbortController|null>(null),analysisKind=useRef('');
 const plan=clipTransitionPlan(state.sources,state.transitions),join=state.transitions.find(item=>item.afterIndex===selected);
 const frameSignature=JSON.stringify([state.sources,state.transitions,speed]);
 const musicSignature=musicEvidenceKey(musicUrl,musicTiming,speed,plan.durationFrames);
 useEffect(()=>{abort.current?.abort();setBeats([]);setMessage('');setBusy('');},[musicSignature]);
 useEffect(()=>{
  if(analysisKind.current!=='beats'){abort.current?.abort();setBusy('');}
  setMatch([]);setTrack(undefined);setMaskPreview(undefined);
 },[frameSignature]);
 useEffect(()=>{
  if(analysisKind.current!=='beats'&&!analysisKind.current.startsWith('auto-')){abort.current?.abort();setBusy('');}
  setTrack(undefined);setMaskPreview(undefined);setTrackingConsent(false);setAlignmentMessage('');
 },[selected]);
 useEffect(()=>()=>abort.current?.abort(),[]);
 const run=async(kind:string,task:(signal:AbortSignal)=>Promise<void>)=>{
  abort.current?.abort();const controller=new AbortController();abort.current=controller;analysisKind.current=kind;
  setBusy(kind);setAutoProgress('');setMessage('');setAlignmentMessage('');
  try{await task(controller.signal);}catch(error){if(!controller.signal.aborted)setMessage(error instanceof Error?error.message:'Analysis could not finish.');}
  finally{if(abort.current===controller){setBusy('');setAutoProgress('');analysisKind.current='';}}
 };
 const sourceUrl=(id:string)=>buildGatewayProxyUrl(projectId?`/content/${projectId}/media?variant=source&source=${encodeURIComponent(id)}`:`/content/${id}/media?variant=source`);
 const readBeats=async(signal:AbortSignal)=>{
  if(!musicUrl)throw Error('Select a music track first.');
  const audio=await decodeBeatAudio(musicUrl,signal);
  const detected=detectAudioBeats(audio.samples,audio.sampleRate).map(beat=>({...beat,timeMs:beat.timeMs+(musicTiming?.startMs??0)})).filter(beat=>beat.timeMs<Math.min(musicTiming?.endMs??Infinity,plan.durationFrames*1000/30/speed));
  signal.throwIfAborted();setBeats(detected);return detected;
 };
 const autoApply=(mode:'beats'|'matches'|'both')=>void run(`auto-${mode}`,async signal=>{
  setAutoReport(undefined);if(detailsRef.current)detailsRef.current.open=true;
  const sample=(id:string,times:number[],signal:AbortSignal)=>sampleTransitionFrames(sourceUrl(id),times,signal);
  const progress=(done:number,total:number)=>setAutoProgress(`${done}/${total} joins`);
  const options={prepareFootage:true,minimumDurationMs:Math.max(protectedEndMs,sequenceDurationMs(state,speed)*.9)};
  const beatResult=mode!=='matches'?automaticallyAlignBeats(state,musicUrl?(beats.length?beats:await readBeats(signal)):[],bounds,speed,options):undefined;
  const lockedJoins=new Set(beatResult?.changes.filter(change=>change.status!=='skipped').map(change=>change.index));
  const matched=mode!=='beats'?await automaticallyMatchJoins(beatResult?.state??state,bounds,speed,sample,signal,progress,mode==='both'?lockedJoins:undefined,options):undefined;
  const result=beatResult&&matched?combineAssistanceResults(beatResult,matched):(beatResult??matched)!;
  signal.throwIfAborted();
  const changed=result.changes.filter(change=>change.status==='changed');
  if(changed.length)onCommit(result.state,changed[0].index);
  setAutoReport({signature:JSON.stringify([result.state.sources,result.state.transitions,speed]),mode:mode==='both'?'Beats & matching joins':mode==='beats'?'Music beats':'Matching joins',changes:result.changes,before:structuredClone(state),kept:false});
  setAlignmentMessage('');setMessage('');
 });
 const handledAutomaticRequest=useRef<string|undefined>(undefined);
 useEffect(()=>{
  if(!automaticRequest||disabled||handledAutomaticRequest.current===automaticRequest)return;
  handledAutomaticRequest.current=automaticRequest;setConsent(true);autoApply('both');
 },[automaticRequest,disabled]);
 const findMatches=()=>void run('matches',async signal=>{
  const results:JoinMatch[]=[];
  for(let i=0;i<Math.min(state.sources.length-1,19);i++){
   const a=state.sources[i],b=state.sources[i+1];
   const [af,bf]=await Promise.all([sampleTransitionFrames(sourceUrl(a.contentId),[Math.max(a.inMs,a.outMs-200),a.outMs-40],signal),sampleTransitionFrames(sourceUrl(b.contentId),[b.inMs+30,Math.min(b.outMs-40,b.inMs+190)],signal)]);
   signal.throwIfAborted();
   const visual=matchFrameScore(af[1],bf[0]),motion=motionMatchScore(af[0],af[1],bf[0],bf[1]);
   results.push({index:i,...visual,motion,score:Math.round(visual.score*.8+motion*20)});
  }
  setMatch(results.sort((a,b)=>b.score-a.score));setMessage('Visual match compares composition, colour and movement. Review a join before making changes.');
 });
 const trackMask=()=>void run('tracking',async signal=>{
  const source=state.sources[selected],duration=plan.joins[selected].durationFrames*1000/30;
  const frames=await sampleTransitionFrames(sourceUrl(source.contentId),[0,1,2,3].map(i=>source.outMs-duration/2+(duration/2)*i/3-40),signal);
  signal.throwIfAborted();
  const canvas=document.createElement('canvas');canvas.width=frames[0].width;canvas.height=frames[0].height;
  canvas.getContext('2d')!.putImageData(new ImageData(new Uint8ClampedArray(frames[0].pixels),frames[0].width,frames[0].height),0,0);
  setMaskPreview(canvas.toDataURL());setTrack(trackRegion(frames,seed));
 });
 const near=beats.filter(beat=>Math.abs(beat.timeMs-(plan.joins[selected]?.offsetFrame??0)*1000/30/speed)<1500).slice(0,6);
 const locked=disabled||!!busy;
 return <details ref={detailsRef} className="clip-transition-assistance mt-2 border-t border-white/10 pt-2 text-xs">
  <summary className="cursor-pointer text-muted-foreground">Transition assistance</summary>
  <div className="mt-2 space-y-2">
   <label className="flex items-start gap-2 text-muted-foreground"><input type="checkbox" checked={consent} onChange={event=>{setConsent(event.target.checked);if(!event.target.checked)abort.current?.abort();}}/>Allow local audio and frame analysis. Auto AI Apply stages changes only when you choose it.</label>
   <div className="flex flex-wrap items-center gap-2">
    <button type="button" className={action} disabled={locked||!consent||!musicUrl} onClick={()=>void run('beats',async signal=>{const detected=await readBeats(signal);setMessage(detected.length?'Select a beat to review, add a cut, or align the selected junction.':'No clear beats were detected.');})}><Music2 size={13}/>Find music beats</button>
    <EditorTooltip content="Align existing joins to nearby music beats where footage allows. Prepares small edge trims when spare footage is missing. Shows the resulting duration before you save."><button type="button" aria-label="Auto AI Apply music beats" className={autoAction} disabled={locked||!consent||!musicUrl} onClick={()=>autoApply('beats')}><WandSparkles size={13}/>Auto AI Apply beats</button></EditorTooltip>
    <button type="button" className={action} disabled={locked||!consent||state.sources.length<2} onClick={findMatches}><ScanLine size={13}/>Find matching joins</button>
    <EditorTooltip content="Compare nearby cut points and stage stronger visual matches. Uses local frame analysis, prepares small trims where useful, and does not save or render."><button type="button" aria-label="Auto AI Apply matching joins" className={autoAction} disabled={locked||!consent||state.sources.length<2} onClick={()=>autoApply('matches')}><WandSparkles size={13}/>Auto AI Apply matches</button></EditorTooltip>
    {busy&&<><span role="status" className="inline-flex items-center gap-1 text-muted-foreground"><LoaderCircle size={12} className="animate-spin"/>Analyzing {autoProgress||'...'}</span><button type="button" className="inline-flex items-center gap-1 text-muted-foreground" onClick={()=>{abort.current?.abort();setMessage('Analysis cancelled. No automatic edits applied.');}}><X size={12}/>Cancel</button></>}
   </div>
   {near.length>0&&<div className="flex flex-wrap gap-1">{near.map(beat=>{
    const alignment=assessBeatAlignment(state,selected,beat.timeMs,bounds,speed);
    return <div key={beat.timeMs} className="inline-flex min-h-8 items-center gap-2 rounded border border-white/10 px-2 py-1">
     <button type="button" className="tabular-nums" disabled={locked} onClick={event=>{event.preventDefault();event.stopPropagation();onSeek(beat.timeMs);}}>{(beat.timeMs/1000).toFixed(2)} s</button>
     <EditorTooltip content={alignment.message}><span tabIndex={alignment.status==='blocked'?0:undefined} className="inline-flex"><button type="button" className="inline-flex items-center gap-1 text-primary disabled:cursor-default disabled:text-muted-foreground" disabled={locked||alignment.status!=='ready'} aria-label={`Align junction to ${(beat.timeMs/1000).toFixed(2)} seconds`} onClick={event=>{
      event.preventDefault();event.stopPropagation();if(alignment.status!=='ready')return;
      onCommit(alignment.next,selected);setAlignmentMessage(`Aligned to ${(beat.timeMs/1000).toFixed(2)} s. Use Apply Changes or Save version to keep this edit.`);
     }}>{alignment.status==='already'?<><Check size={12}/>On beat</>:'Align junction'}</button></span></EditorTooltip>
     <button type="button" className="text-primary" disabled={locked} onClick={event=>{event.preventDefault();event.stopPropagation();try{onCommit(splitAtMeasuredBeat(state,beat.timeMs,crypto.randomUUID(),speed));setAlignmentMessage(`Cut added at ${(beat.timeMs/1000).toFixed(2)} s. Save your changes to keep it.`);}catch(error){setAlignmentMessage(error instanceof Error?error.message:'This beat cannot be applied.');}}}>Add cut</button>
    </div>;
   })}</div>}
   {near.length>0&&near.every(beat=>assessBeatAlignment(state,selected,beat.timeMs,bounds,speed).status==='blocked')&&<p className="!m-0 text-[11px] leading-4 text-muted-foreground">Manual alignment needs spare footage. Auto AI Apply can prepare small trims for you.</p>}
   {match.length>0&&<div className="max-h-36 space-y-1 overflow-y-auto">{match.map(row=><div key={row.index} className="flex items-center justify-between gap-2 rounded border border-white/10 px-2 py-1"><span title={`Position ${Math.round(row.position*100)}%, composition ${Math.round(row.composition*100)}%, colour ${Math.round(row.colour*100)}%, motion ${Math.round(row.motion*100)}%`}>Clips {row.index+1} → {row.index+2} · {row.score}% visual match</span><button type="button" className="shrink-0 text-primary" disabled={locked} onClick={()=>onReviewJoin(row.index)}>Review join</button></div>)}</div>}
   {autoReport?.signature===frameSignature&&<div className="rounded-md border border-primary/25 bg-primary/5 p-2.5" aria-live="polite">
    <div className="flex flex-wrap items-center justify-between gap-1 font-medium"><span>{autoReport.changes.some(change=>change.status==='changed')?'Automatic result applied to preview':'Automatic result'}</span><span className="text-primary">{autoReport.changes.filter(change=>change.status==='changed').length} joins adjusted</span></div>
    <p className="!mb-0 !mt-1 text-[11px] leading-4 text-muted-foreground">{autoReport.mode} · Duration {(sequenceDurationMs(autoReport.before,speed)/1000).toFixed(2)} s → {(sequenceDurationMs(state,speed)/1000).toFixed(2)} s · {draftPending?'Not saved':'No pending timeline changes'}</p>
    {autoReport.changes.some(change=>change.status==='changed')&&<div className="mt-2 flex flex-wrap items-center gap-2">
     <button type="button" className={autoAction} disabled={locked} onClick={onPlayResult}>Play result</button>
     {draftPending&&<><button type="button" className={action} disabled={locked||autoReport.kept} onClick={()=>setAutoReport({...autoReport,kept:true})}>{autoReport.kept?'Changes kept':'Keep changes'}</button><button type="button" className={action} disabled={locked} onClick={()=>{onCommit(autoReport.before);setAutoReport(undefined);setAlignmentMessage('Automatic result discarded. Your previous timeline is restored.');}}>Discard</button></>}
    </div>}
    <details className="mt-2 text-[11px] text-muted-foreground"><summary className="cursor-pointer">What changed</summary><div className="mt-1 max-h-36 space-y-1 overflow-y-auto">{autoReport.changes.map(change=><div key={change.index} className="border-t border-white/5 pt-1"><span className="font-medium text-foreground">Join {change.index+1} · {change.status==='changed'?`${(change.beforeMs/1000).toFixed(2)} s → ${(change.afterMs/1000).toFixed(2)} s`:change.status==='skipped'?'Kept unchanged':'Already suitable'}</span><p className="!m-0 leading-4">{change.reason}</p></div>)}</div></details>
    <p className="!mb-0 !mt-2 text-[11px] leading-4 text-muted-foreground">{autoReport.changes.some(change=>change.status==='changed')?(draftPending?'The result is already on your timeline. Play it, then save if you like it, or Discard to restore your previous edit.':'Timeline saved. Render to update the final video.'):(autoReport.changes.every(change=>change.status==='unchanged')?'No change needed. These joins already fit the available evidence.':'Your current edit was kept. Open What changed to see why an adjustment was not suitable.')}</p>
   </div>}
   {join?.type==='mask_reveal'&&<div className="space-y-2 border-t border-white/10 pt-2">
    <label className="flex items-center gap-2">Mask<select value={join.maskMode??'circle'} disabled={locked} className="rounded border border-white/10 bg-background p-1" onChange={event=>{const mode=event.target.value;if(mode!=='tracked')onMask({maskMode:mode as TransitionOptions['maskMode'],maskTrack:undefined});}}><option value="circle">Circle</option><option value="rectangle">Rectangle</option><option value="luma">Brightness</option>{join.maskMode==='tracked'&&<option value="tracked">Tracked region</option>}</select></label>
    <div className="grid grid-cols-3 gap-2">{(['x','y','size'] as const).map(key=><label key={key} className="min-w-0 text-muted-foreground">{key==='x'?'Horizontal':key==='y'?'Vertical':'Size'}<input aria-label={`Mask ${key}`} className="block w-full accent-violet-400" type="range" min={.1} max={.9} step={.02} value={seed[key]} disabled={locked} onChange={event=>{const next={...seed,[key]:Number(event.target.value)};setSeed(next);setTrack(undefined);onMask({maskX:next.x,maskY:next.y,maskSize:next.size});}}/></label>)}</div>
    <label className="flex items-start gap-2 text-muted-foreground"><input type="checkbox" checked={trackingConsent} onChange={event=>{setTrackingConsent(event.target.checked);if(!event.target.checked){abort.current?.abort();setTrack(undefined);}}}/>Allow local tracking of the selected region. Review the outline before applying it.</label>
    <button type="button" disabled={locked||!trackingConsent} className={action} onClick={trackMask}>Track selected region</button>
    {track&&<div className="flex items-center gap-3"><svg viewBox="0 0 100 100" className="h-24 w-24 rounded bg-white/5" aria-label="Tracked region outline preview">{maskPreview&&<image href={maskPreview} width="100" height="100"/>}{track.map((frame,i)=><polygon key={i} points={frame.points.map(point=>`${point.x*100},${point.y*100}`).join(' ')} fill="none" stroke={i===0?'#b8aaff':'#a4b9b1'} strokeWidth="1"/>)}</svg><button type="button" className="text-primary" disabled={locked||!trackingConsent} onClick={()=>{onMask({maskMode:'tracked',maskTrack:track});setTrack(undefined);}}>Apply reviewed mask</button></div>}
   </div>}
   <p role="status" aria-live="polite" className="clip-transition-feedback !m-0 flex min-h-10 items-start gap-1 text-[11px] leading-4 text-muted-foreground">{(alignmentMessage||message)&&<>{alignmentMessage.startsWith('Aligned')?<Check size={12} className="mt-0.5 shrink-0 text-emerald-400"/>:<Info size={12} className="mt-0.5 shrink-0"/>}<span>{alignmentMessage||message}</span></>}</p>
  </div>
 </details>;
}
