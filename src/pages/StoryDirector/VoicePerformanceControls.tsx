import {AudioLines,ChevronDown,Clock3,Gauge,Mic,Pause,SlidersHorizontal,Sparkles} from 'lucide-react';
import {StoryTimingSlider} from './StoryTimingSlider';
import {StoryEngineNotice} from './StoryEngineNotice';
import {useEffect,useState} from 'react';
import {Button} from '@/components/ui/button';
import {VoiceSelectOptions} from '@/components/audio/VoiceSelectOptions';
import {compileNarrationPerformance,DEFAULT_NARRATION_PERFORMANCE,NARRATION_EMOTIONS,NARRATION_DELIVERY_STYLES,narrationPerformanceCapabilities,type NarrationPerformance} from '@/lib/storyCore/contracts/voice-performance';
import {resolvedStoryVoicePerformance,storyVoiceSpeakingBudget,storyVoiceTimingSample,scopeMatchesVoiceLine,storyVoicePerformanceContext} from '@/lib/storyCore/contracts/audio-performance';
import {audioScopeRange,resolvedAudioIdentity,storyAudioProfiles,storySpokenLines,type StoryAudioScope} from '@/lib/storyCore/contracts/audio-hierarchy';
import {resolveCommentaryVoicePersona,suggestCommentaryVoice,supportsPremiumVoice} from '@/lib/storyCore/contracts/voice-catalog';
import type {MasterStoryDraft} from '@/lib/storyCore/contracts/planning';
import type {StoryProductionWorkspace} from '@/lib/storyCore/contracts/production';
import './voicePerformanceControls.css';

export function VoicePerformanceControls({direction,workspace,scope,disabled,onCommand,onReviewTiming,onDraftChange}:{direction:MasterStoryDraft;workspace:StoryProductionWorkspace;scope:StoryAudioScope;disabled:boolean;onCommand?:(value:Record<string,unknown>)=>void;onReviewTiming?:(lineId:string)=>void;onDraftChange?:(dirty:boolean)=>void}){
 const lines=storySpokenLines(direction).filter(line=>scopeMatchesVoiceLine(scope,line,direction)),[speaker,setSpeaker]=useState(''),line=lines.find(value=>value.speakerId===speaker)??lines[0];
 const resolved=line?resolvedStoryVoicePerformance(direction,workspace,line):undefined,local=workspace.voicePerformance?.find(value=>value.directionId===direction.id&&value.scope.kind===scope.kind&&value.scope.id===scope.id&&value.speakerId===line?.speakerId)?.values;
 const signature=JSON.stringify(local??{}),scopeKey=direction.id+scope.kind+scope.id+(line?.speakerId??'');
 const [filtersOpen,setFiltersOpen]=useState(false);
 const [draft,setDraft]=useState<Partial<NarrationPerformance>>(local??{}),[locale,setLocale]=useState(''),[gender,setGender]=useState<''|'female'|'male'>('');
 useEffect(()=>setDraft(JSON.parse(signature)),[signature,scopeKey]);
 const dirty=JSON.stringify(draft)!==signature;
 useEffect(()=>{onDraftChange?.(dirty);return()=>onDraftChange?.(false);},[dirty,scopeKey,onDraftChange]);
 if(!line)return null;
 const identity=resolvedAudioIdentity(direction,workspace,line.speakerId).identity,voiceId=identity?.voiceId??suggestCommentaryVoice(storyAudioProfiles(direction).profiles.find(profile=>profile.speakerId===line.speakerId)?.characteristics??''),quality=identity?.quality??'standard',provider=quality==='premium'?'elevenlabs':'google',caps=narrationPerformanceCapabilities(provider),value={...DEFAULT_NARRATION_PERFORMANCE,...resolved?.performance,...draft};
 const update=(change:Partial<NarrationPerformance>)=>setDraft(current=>({...current,...change}));
 const windowMs=(line.endFrame-line.startFrame)*1000*direction.timeline.output.frameRate.denominator/direction.timeline.output.frameRate.numerator;
 const owner=direction.scenes.find(scene=>scene.id===line.sceneId),storyPassage=owner?.audioPlan?.narration.some(segment=>`scene:${owner.id}:${segment.id}`===line.lineId&&segment.scope==='story'),lineScope:StoryAudioScope=storyPassage?{kind:'story',id:direction.id}:line.lineId.startsWith('shot:')?{kind:'shot',id:line.shotIds[0]}:{kind:'scene',id:line.sceneId},range=audioScopeRange(direction,lineScope),scopeMs=(range.endFrame-range.startFrame)*1000*direction.timeline.output.frameRate.denominator/direction.timeline.output.frameRate.numerator;

 let estimate:ReturnType<typeof compileNarrationPerformance>|undefined,issue='';try{estimate=compileNarrationPerformance(line.text,value,{provider,context:storyVoicePerformanceContext(direction,line),windowMs:storyVoiceSpeakingBudget(direction,workspace,line,value,{provider,voiceId,quality}),savedSpeech:storyVoiceTimingSample(direction,workspace,line,voiceId,quality)});}catch(error){issue=error instanceof Error?error.message:'Review performance settings.';}
 const paceTarget=(value.paceMode==='user'?value.targetWpm:estimate?.targetWpm)??140,speed=(paceTarget/140).toFixed(2);
 const voiceChange=(id:string,nextQuality=quality)=>onCommand?.({operation:'identity',speakerId:line.speakerId,voiceId:id,quality:nextQuality,languageCode:resolveCommentaryVoicePersona(id).languageCode});
 const pitch=value.pitch??estimate?.pitch??0;
 const expression=value.expressiveness??estimate?.style??0.2;
 const premium=supportsPremiumVoice(voiceId);
 const over=!!estimate&&estimate.estimatedSpeechMs>windowMs;
 return <details className="vpc-controls" aria-label="Narration performance"><summary>Voice performance<small>{local?'Custom':'Inherited'}</small></summary><div className="vpc-body vp-studio">
 {new Set(lines.map(value=>value.speakerId)).size>1&&<label>Speaker<select value={line.speakerId} disabled={disabled} onChange={event=>setSpeaker(event.target.value)}>{[...new Set(lines.map(value=>value.speakerId))].map(id=><option key={id} value={id}>{direction.bible.characters.find(value=>value.id===id)?.name??'Narrator'}</option>)}</select></label>}

 <div className="vp-persona">
  <div className="vp-head">
   <span><Mic size={15} aria-hidden="true"/>Persistent voice</span>
   <button type="button" aria-expanded={filtersOpen} onClick={()=>setFiltersOpen(open=>!open)}>
    <SlidersHorizontal size={13}/>Filters{locale||gender?' · '+[locale,gender].filter(Boolean).length:''}
   </button>
  </div>
  {filtersOpen&&<div className="vpc-filter-bar"><select aria-label="Filter voice locale" value={locale} onChange={event=>setLocale(event.target.value)}><option value="">All English accents</option>{[['en-US','American'],['en-GB','British'],['en-AU','Australian'],['en-IN','Indian']].map(([id,label])=><option key={id} value={id}>{label}</option>)}</select><select aria-label="Filter voice gender" value={gender} onChange={event=>setGender(event.target.value as typeof gender)}><option value="">All voices</option><option value="female">Female</option><option value="male">Male</option></select></div>}
  <div className="vp-picker"><select aria-label="Persistent voice" value={voiceId} disabled={disabled||!onCommand} onChange={event=>voiceChange(event.target.value)}><VoiceSelectOptions value={voiceId} quality={quality} locale={locale} gender={gender||undefined}/></select><ChevronDown size={15} aria-hidden="true"/></div>
  <div className="vp-quality"><span>Voice quality</span>
   <div className="vp-switch" role="group" aria-label="Voice quality">
    {(['standard','premium'] as const).map(id=><button type="button" key={id} aria-pressed={quality===id}
     disabled={disabled||!onCommand||(id==='premium'&&!premium)} title={id==='premium'&&!premium?'Premium is unavailable for this voice':undefined}
     onClick={()=>{if(id!==quality)voiceChange(voiceId,id);}}>{id==='standard'?'Standard':'Premium'}</button>)}
   </div>
  </div>
 </div>
 <div className="vp-delivery">
  <label><span><Sparkles size={14}/>Emotion</span><select aria-label="Emotion" value={value.emotion} disabled={disabled} onChange={event=>update({emotion:event.target.value as NarrationPerformance['emotion']})}>{NARRATION_EMOTIONS.map(id=><option key={id} value={id} disabled={id==='custom'}>{id==='auto'?'Follow story':id==='custom'?'Custom · unsupported':id[0].toUpperCase()+id.slice(1)}</option>)}</select></label>
  <div><span><AudioLines size={14}/>Intensity</span>
   <div className="vp-switch" role="group" aria-label="Intensity">
    {(['subtle','balanced','strong'] as const).map(id=><button type="button" key={id} disabled={disabled} aria-pressed={value.intensity===id}
     onClick={()=>update({intensity:id})}>{id[0].toUpperCase()+id.slice(1)}</button>)}
   </div>
  </div>
 </div>
 <div className="vpc-pace-control">
  <div className="vpc-pace-heading"><label htmlFor={`pace-${scope.kind}-${scope.id}`}><Gauge size={14}/>Speech speed <output>{speed}×</output></label><button type="button" className="sa-line-refine-link" aria-pressed={value.paceMode==='recommended'} disabled={disabled} onClick={()=>update({paceMode:'recommended',targetWpm:undefined})}>{value.paceMode==='recommended'?'Following story':'Follow story'}</button></div>
  <StoryTimingSlider id={`pace-${scope.kind}-${scope.id}`} aria-label="Speech speed" aria-valuetext={`${speed} times normal speed`} min={Math.max(60,Math.ceil(140*caps.rateRange[0]))} max={Math.min(200,Math.floor(140*caps.rateRange[1]))} step="1" value={paceTarget} disabled={disabled} onChange={event=>update({paceMode:'user',targetWpm:Number(event.target.value)})}/>
  <div className="vpc-speed-scale"><span>Slower</span><span>Faster</span></div>
 </div>
 <div className="vp-timing" data-over={over}>
  <div className="vp-head" aria-live="polite">
   <span><Clock3 size={13}/>Estimated speech <b>{estimate?(estimate.estimatedSpeechMs/1000).toFixed(2)+'s':'—'}</b></span>
   <span>Speaking window <b>{(windowMs/1000).toFixed(2)}s</b></span>
  </div>
  <div className="vp-meter" aria-hidden="true"><div style={{width:estimate&&windowMs>0?Math.min(100,100*estimate.estimatedSpeechMs/windowMs)+'%':'0%'}}/></div>
  {(Math.abs(scopeMs-windowMs)>1||onReviewTiming)&&<div className="vpc-window-caption">
   {Math.abs(scopeMs-windowMs)>1&&<small>{lineScope.kind==='story'?'Story':lineScope.kind==='shot'?'Shot':'Scene'} duration: {(scopeMs/1000).toFixed(2)}s</small>}
   {onReviewTiming&&<button type="button" className="sa-line-refine-link" disabled={disabled||dirty} title={dirty?'Save performance before reviewing timing':'Review narration placement without generating audio'} onClick={()=>onReviewTiming(line.lineId)}>Review timing</button>}
  </div>}
 </div>
 {over&&<StoryEngineNotice className="vpc-warning" tone="warning">Speech needs more time. Review timing or adjust speed.</StoryEngineNotice>}
 {issue&&<StoryEngineNotice className="vpc-warning" tone="warning">{issue}</StoryEngineNotice>}
 {dirty&&<small className="vpc-guidance">Save, then regenerate to apply changes.</small>}
 <details className="vpc-advanced">
  <summary><SlidersHorizontal size={14} aria-hidden="true"/>Advanced<ChevronDown size={14} aria-hidden="true"/></summary>
  <div className="vp-fine">
   {owner?.audioPlan?.pauses.trim()&&!/^(none|no pauses|n\/a)$/i.test(owner.audioPlan.pauses.trim())&&
    <details className="vpc-pause-note"><summary><Clock3 size={13} aria-hidden="true"/>Planned pauses<ChevronDown size={13} aria-hidden="true"/></summary><p>{owner.audioPlan.pauses}</p></details>}
   <label className="vp-fine-row"><span><Mic size={14} aria-hidden="true"/>Delivery style</span>
    <select aria-label="Delivery style" title="Guides the voice’s delivery. Results can vary." value={value.deliveryStyle??''} disabled={disabled}
     onChange={event=>update({deliveryStyle:(event.target.value||undefined) as NarrationPerformance['deliveryStyle']})}>
     <option value="">Follow story</option>
     {NARRATION_DELIVERY_STYLES.map(id=><option key={id} value={id}>{id[0].toUpperCase()+id.slice(1)}</option>)}
    </select>
   </label>
   {caps.pauses!=='unsupported'&&<div className="vp-fine-row">
    <span><Pause size={14} aria-hidden="true"/>Pause style</span>
    <div className="vp-switch" role="group" aria-label="Pause style">
     {(['natural','measured','dramatic'] as const).map(id=><button type="button" key={id} disabled={disabled} aria-pressed={value.pauseStyle===id}
      onClick={()=>update({pauseStyle:id})}>{id[0].toUpperCase()+id.slice(1)}</button>)}
    </div>
   </div>}
   {caps.emphasis!=='unsupported'&&<div className="vp-fine-row">
    <span><AudioLines size={14} aria-hidden="true"/>Emphasis</span>
    <div className="vp-switch" role="group" aria-label="Emphasis">
     {(['none','moderate','strong'] as const).map(id=><button type="button" key={id} disabled={disabled} aria-pressed={value.emphasis===id}
      onClick={()=>update({emphasis:id})}>{id[0].toUpperCase()+id.slice(1)}</button>)}
    </div>
   </div>}
   {caps.pitch!=='unsupported'&&<div className="vp-fine-slider">
    <div className="vp-head"><span><AudioLines size={14} aria-hidden="true"/>Pitch</span>
     <b>{value.pitch===undefined?'Auto':(value.pitch>0?'+':'')+value.pitch+' st'}</b>
    </div>
    <StoryTimingSlider aria-label="Narration pitch" aria-valuetext={(value.pitch===undefined?'Automatic, ':'')+pitch+' semitones'} min={-6} max={6} step={0.5} value={pitch} disabled={disabled} onChange={event=>update({pitch:event.currentTarget.valueAsNumber})}/>
    <div className="vpc-speed-scale"><span>Lower</span><span>Higher</span></div>
   </div>}
   {caps.expressiveness!=='unsupported'&&<div className="vp-fine-slider">
    <div className="vp-head"><span><Sparkles size={14} aria-hidden="true"/>Expressiveness</span><b>{Math.round(expression*100)}%</b></div>
    <StoryTimingSlider aria-label="Narration expressiveness" aria-valuetext={Math.round(expression*100)+'%'} min={0} max={1} step={0.05} value={expression} disabled={disabled} onChange={event=>update({expressiveness:event.currentTarget.valueAsNumber})}/>
    <div className="vpc-speed-scale"><span>Subtle</span><span>Expressive</span></div>
   </div>}
  </div>
 </details>
 <footer><Button size="sm" variant="ghost" disabled={disabled||!onCommand||!local} onClick={()=>onCommand?.({operation:'performance',scope,speakerId:line.speakerId,reset:true})}>Reset to inherited</Button><Button size="sm" className="sb-primary-action" disabled={disabled||!onCommand||!!issue||JSON.stringify(draft)===signature} onClick={()=>onCommand?.({operation:'performance',scope,speakerId:line.speakerId,performance:draft})}>Save performance</Button></footer>
 </div></details>;
}
