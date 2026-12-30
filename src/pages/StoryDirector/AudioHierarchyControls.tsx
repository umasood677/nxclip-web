import {audioSelection,toggleAudioShots} from './audioSelection';
import {sharedAudioPlacements} from '@/lib/storyCore/contracts/audio-placement';
import {AUDIO_CATALOG_CATEGORIES,audioCatalogApi,catalogLibraryItem,type CatalogCategory,type CatalogAudioAsset} from '@/services/audioCatalogApi';
import {pickerRecommendations,rankPublishedAudio} from './rankPublishedAudio';
import {StoryAudioSlider} from './StoryAudioSlider';
import {VoicePerformanceControls} from './VoicePerformanceControls';
import {storyAudioRecommendations} from './audioRecommendations';
import {ScopedAudioMixer} from './ScopedAudioMixer';
import {useStoryRemovalConfirmation} from './useStoryRemovalConfirmation';
import {useEffect,useId,useState} from 'react';
import {Clapperboard,Layers,Repeat,RotateCcw,Play,Timer,Headphones,Music2,Plus,AudioLines,Wind,ArrowRightLeft,Search,Sparkles,SlidersHorizontal,ChevronDown} from 'lucide-react';
import {contentApi} from '@/services/apiClient';
import {Skeleton} from '@/components/ui/skeleton';
import {EmptyState} from '@/components/common/EmptyState';
import {defaultStoryAudioMix,audioScopeRange,type StoryAudioScope,type StoryAudioAssetTrack} from '@/lib/storyCore/contracts/audio-hierarchy';
import type {MasterStoryDraft} from '@/lib/storyCore/contracts/planning';
import type {StoryProductionWorkspace} from '@/lib/storyCore/contracts/production';
import {formatStoryRange} from '@/lib/storyCore/contracts/timing';
import {TrackSourceEditor} from './TrackSourceEditor';
import {StoryEngineNotice} from './StoryEngineNotice';
import {useContentLibrary} from '../ContentLibrary/lib/useContentLibrary';
import {canReuseLibraryContent} from '../ContentLibrary/lib/libraryModel';
import {LibraryAudioRow,useLibraryAudio} from '../ContentLibrary/components/LibraryAudio';
import type {LibraryItem} from '@/services/contentLibraryApi';
import '../ContentLibrary/library.css';

export type AudioCommand=(command:Record<string,unknown>)=>void;
type Props={disabled?:boolean;direction:MasterStoryDraft;workspace?:StoryProductionWorkspace;scope:StoryAudioScope;onCommand?:AudioCommand;onReviewTiming?:(lineId:string)=>void;onPerformanceDraftChange?:(dirty:boolean)=>void};
export function AudioHierarchyControls({direction,workspace,scope,onCommand,onReviewTiming,onPerformanceDraftChange,disabled=false}:Props){
 const removal=useStoryRemovalConfirmation(),libraryId=useId();
 const [libraryOpen,setLibraryOpen]=useState(false);
 useEffect(()=>setLibraryOpen(false),[direction.id,scope.kind,scope.id]);
 const saved=workspace?.audioMix?.find(value=>value.directionId===direction.id)??defaultStoryAudioMix(direction.id),[mix,setMix]=useState(saved),[role,setRole]=useState<StoryAudioAssetTrack['role']>(scope.kind==='shot'?'effects':scope.kind==='scene'?'ambience':'music');
 useEffect(()=>setMix(saved),[workspace?.version,direction.id]);
 const tracks=(workspace?.audioTracks??[]).filter(value=>value.directionId===direction.id&&(value.scope.kind===scope.kind&&value.scope.id===scope.id||value.scope.kind==='shots'&&(scope.kind==='story'||value.scope.shotIds.some(id=>scope.kind==='shot'?id===scope.id:direction.shots.find(shot=>shot.id===id)?.sceneId===scope.id))));
 return <div className="ah-controls">{workspace&&<VoicePerformanceControls direction={direction} workspace={workspace} scope={scope} disabled={disabled} onCommand={onCommand} onReviewTiming={onReviewTiming} onDraftChange={onPerformanceDraftChange}/>}{workspace&&<ScopedAudioMixer direction={direction} workspace={workspace} scope={scope} disabled={disabled} onCommand={onCommand}/>}
  {scope.kind==='story'&&<details className="ah-mixer"><summary><Headphones size={13}/>Legacy story defaults</summary><div className="ah-mix-grid">{(['voice','music','ambience','effects','native','ducking'] as const).map(key=><label key={key}><span>{key==='ducking'?'Sound under speech':key==='native'?'Native source':key.charAt(0).toUpperCase()+key.slice(1)}</span><StoryAudioSlider aria-label={`${key} volume`} value={mix[key]} disabled={!onCommand} onCommit={volume=>{setMix(value=>({...value,[key]:volume}));onCommand?.({operation:'mix',mix:{[key]:volume}});}}/><output>{Math.round(mix[key]*100)}%</output></label>)}</div><label className="ah-native-choice">Source audio<select aria-label="Native source audio" value={mix.nativeMode} disabled={!onCommand} onChange={event=>onCommand?.({operation:'mix',mix:{nativeMode:event.target.value}})}><option value="preserve">Keep source audio</option><option value="mute">Mute source audio</option></select></label><small>Native audio stays combined with its video. Music and ambience lower during generated speech; no source separation is implied.</small></details>}
  <section className="ah-assets"><header><div><h4><Music2 size={13}/>Music, ambience &amp; effects</h4><small>{tracks.length?`${tracks.length} ${tracks.length===1?'track':'tracks'}`:'No tracks in this scope'}</small></div><button type="button" className="ah-attach-toggle" aria-expanded={libraryOpen} aria-controls={libraryId} disabled={disabled||!onCommand} onClick={()=>setLibraryOpen(value=>!value)}><Plus size={13} aria-hidden="true"/>Browse Audio Library</button></header>
   {tracks.map(track=><TrackSourceEditor key={[track.id,track.audio.id,track.sourceInFrame,track.startFrame,track.endFrame].join(':')}
    track={track} direction={direction} disabled={disabled} onCommand={onCommand}
    remove={()=>removal.request({title:'Remove this '+track.role+' track?',description:'This removes the track from the story mix. Saved audio media is kept.',action:'Remove track',run:()=>onCommand?.({operation:'remove',trackId:track.id})})}/>)}
   <ExistingAudioLibrary key={JSON.stringify([direction.id,scope.kind,scope.id])} open={libraryOpen} panelId={libraryId} direction={direction} workspace={workspace} scope={scope} role={role} onRole={setRole} onCommand={onCommand}/>

  </section>
 {removal.dialog}
 </div>;
}

/** Existing attachment workflow, with bounded owned-media browsing and a separate bundled catalog. */
const categoryIcons={music:Music2,ambience:Wind,effects:AudioLines,transitions:ArrowRightLeft};
const audioRole=(id:CatalogCategory)=>id==='transitions'?'effects':id;

function ExistingAudioLibrary({direction,workspace,scope,role,onRole,onCommand,open,panelId}:Props&{open:boolean;panelId:string;role:StoryAudioAssetTrack['role'];onRole:(role:StoryAudioAssetTrack['role'])=>void}){
 const [search,setSearch]=useState(''),[query,setQuery]=useState(''),[catalog,setCatalog]=useState<Array<{id:string;title:string;catalogId?:string;previewSrc?:string}>>([]),[catalogError,setCatalogError]=useState(''),[attempt,setAttempt]=useState(0);
 const [asked,setAsked]=useState(false);
 const [extra,setExtra]=useState<CatalogAudioAsset[]>([]);
 const [scanning,setScanning]=useState(false),[partial,setPartial]=useState(false);
 const [continuity,setContinuity]=useState<'continue'|'restart'|'custom'>('continue'),[offset,setOffset]=useState(0),[selection,setSelection]=useState<string[]>(),[instrumental,setInstrumental]=useState(false);
 const {scope:attachScope,scenes:sceneOptions,shotIds,summary,isDefault}=audioSelection(direction,scope,selection);
 const selectedScenes=sceneOptions.filter(scene=>scene.checked||scene.partial);
 const empty=shotIds.length===0;
 const spans=sharedAudioPlacements(direction,attachScope);
 const toggle=(ids:string[],checked:boolean)=>setSelection(previous=>toggleAudioShots(previous??shotIds,ids,checked));
 const [delay,setDelay]=useState(0),[repeat,setRepeat]=useState(false);
 const [counts,setCounts]=useState<Record<string,number>>(),[loading,setLoading]=useState(false);
 const [category,setCategory]=useState<CatalogCategory|'all'>(role),[page,setPage]=useState(1),[more,setMore]=useState(false),[shared,setShared]=useState<CatalogAudioAsset[]>([]),[warning,setWarning]=useState(''),[pending,setPending]=useState(false),[replace,setReplace]=useState('');
 const all=category==='all';
 const selectCategory=(next:CatalogCategory|'all')=>{
   if(category===next)return;
   setCategory(next);setPage(1);setReplace('');setInstrumental(false);setRepeat(false);setDelay(0);
   if(next!=='all')onRole(audioRole(next));
 };
 const current=(workspace?.audioTracks??[]).filter(t=>t.directionId===direction.id&&t.role===role);
 const choices=current.filter(t=>t.scope.kind===attachScope.kind&&t.scope.id===attachScope.id);
 const selectedRange=audioScopeRange(direction,attachScope),rate=direction.timeline.output.frameRate;
 const context=direction.shots.filter(t=>{const span=audioScopeRange(direction,{kind:'shot',id:t.id});return span.endFrame>selectedRange.startFrame&&span.startFrame<selectedRange.endFrame&&(attachScope.kind!=='shots'||attachScope.shotIds.includes(t.id));});
 const sceneIds=new Set(context.map(shot=>shot.sceneId));
 const scenes=direction.scenes.filter(scene=>sceneIds.has(scene.id));
 const brief=[direction.title,direction.creativeIntent,direction.bible.continuity,direction.audioPlan,
   ...scenes.map(({emotion,environment,audioIntent,transitionIntent,audioPlan})=>[emotion,environment,audioIntent,transitionIntent,audioPlan]),
   ...context.map(({intent,cinematography,soundCues,audioTransitionGuidance})=>[intent,cinematography,soundCues,audioTransitionGuidance])];
 const hasSpeech=context.some(t=>!!t.narration||!!t.dialogue.length)||
   scenes.some(scene=>scene.audioPlan?.narration.some(line=>line.shotIds.some(id=>context.some(shot=>shot.id===id))));
 const duration=context.reduce((n,t)=>{const r=audioScopeRange(direction,{kind:'shot',id:t.id});return n+r.endFrame-r.startFrame},0)*1000*rate.denominator/rate.numerator;
 const ranked=rankPublishedAudio(shared,JSON.stringify(brief),duration,current.map(t=>Reflect.get(t,'catalogId')),hasSpeech);

 useEffect(()=>{setReplace('')},[attachScope.kind,attachScope.id,role,direction.id]);
 useEffect(()=>{
  if(!open||!workspace)return;
  const c=new AbortController();
  setLoading(true);setWarning('');setShared([]);setMore(false);setAsked(false);
  void audioCatalogApi.list({category:all?undefined:category,page,q:query||undefined},c.signal).then(data=>{
    if(!c.signal.aborted){setCounts(data.categoryCounts);setShared(data.items);setMore(data.hasMore)}
  }).catch(()=>{if(!c.signal.aborted)setWarning('Audio Library could not load.')}).finally(()=>{if(!c.signal.aborted)setLoading(false)});
  return ()=>c.abort();
 },[open,workspace?.master.id,category,page,query]);
 useEffect(()=>{
   setExtra([]);setPartial(false);setScanning(false);
   if(!asked||!open||!workspace||(!more&&page===1))return;
   const c=new AbortController();
   setScanning(true);
   async function scan(){
     const rows:CatalogAudioAsset[]=[];
     try{
       for(let index=1;!c.signal.aborted;index++){
         if(index===page){if(!more)break;continue;}
         const result=await audioCatalogApi.list({category:category==='all'?undefined:category,page:index,q:query||undefined},c.signal);
         rows.push(...result.items);
         if(!result.hasMore||!result.items.length)break;
       }
       if(!c.signal.aborted)setExtra(rows);
     }catch{if(!c.signal.aborted)setPartial(true)}
     finally{if(!c.signal.aborted)setScanning(false)}
   }
   void scan();
   return ()=>c.abort();
 },[asked,open,workspace?.master.id,category,page,query,more]);
 const placement={scope:attachScope,role,continuity,sourceInFrame:continuity==='custom'?Math.round(offset*direction.timeline.output.frameRate.numerator/direction.timeline.output.frameRate.denominator):0,instrumentalReviewed:instrumental};
 const library=useContentLibrary({studio:'all',view:'assets',category:'audio',mediaType:'audio',status:'all',q:query,sort:'newest'},open&&!!workspace);
 const player=useLibraryAudio(`${open}:${direction.id}:${scope.kind}:${scope.id}:${category}:${page}:${query}`);
 useEffect(()=>{const timer=setTimeout(()=>{setPage(1);setQuery(search)},300);return()=>clearTimeout(timer);},[search]);
 useEffect(()=>{if(!open||!workspace)return;let active=true;setCatalogError('');
  void contentApi.storyDirector.productionCommand<{items:Array<{id:string;title:string;catalogId?:string;previewSrc?:string}>}>(workspace.master.id,'audio/library',{catalogOnly:true}).then(result=>{if(active)setCatalog(result.items.filter(item=>!!item.catalogId));}).catch(()=>{if(active)setCatalogError('The bundled audio catalog could not load. Your saved audio is unchanged.');});
  return()=>{active=false;};
 },[open,workspace?.master.id,attempt]);
 const catalogItems:LibraryItem[]=catalog.filter(item=>item.title.toLowerCase().includes(query.toLowerCase())).map(item=>({id:'catalog:'+item.id,kind:'asset',title:item.title,mediaType:'audio',studio:'other',origin:'imported',purpose:'Bundled audio',status:'generated',createdAt:'',mediaPath:item.previewSrc?.startsWith('/music/')?item.previewSrc:undefined}));
 const sharedRow=(asset:CatalogAudioAsset)=><LibraryAudioRow key={asset.id} item={{...catalogLibraryItem(asset),title:asset.title+(all?' · '+AUDIO_CATALOG_CATEGORIES.find(([id])=>id===asset.category)?.[1]:'')+(asset.uatOnly?' · Local UAT only':'')}} transport={player} actions={<button type="button" className="text-xs text-sky-400" disabled={empty||!onCommand||pending} onClick={async()=>{
     setPending(true);setWarning('');
     try{const {contentId}=await audioCatalogApi.select(asset.id);
       const target=audioRole(asset.category);
       onCommand?.({...placement,role:target,operation:'attach',contentId,catalogId:asset.id,startFrame:target==='effects'?delay:0,loop:target!=='effects'&&repeat,trackId:replace||undefined});
     }catch{setWarning('Recording unavailable. Refresh the catalog before attaching.')}finally{setPending(false)}
   }}>{replace?'Replace':'Use audio'}</button>}/>;
 const ownedRow=(item:LibraryItem)=><LibraryAudioRow key={`${item.source?.kind}:${item.id}`} item={item} transport={player} actions={<button type="button" className="shrink-0 text-xs text-sky-400 disabled:text-zinc-500" disabled={empty||!onCommand||!canReuseLibraryContent(item,'audio')} title={item.source?.kind!=='content'?'Open its originating workspace to reuse this asset.':undefined} onClick={()=>onCommand?.({operation:'attach',...placement,contentId:item.source?.id||item.id})}>{item.source?.kind==='content'?'Use audio':'Project only'}</button>}/>;
 const suggestions=asked&&!empty&&!scanning?pickerRecommendations(
   [...new Map([...shared,...extra].map(asset=>[asset.id,asset])).values()],
   {
    music:scenes.map(scene=>scene.audioPlan?.musicDirection).join(' ').trim()||direction.audioPlan?.musicDirection||'',
    ambience:scenes.flatMap(scene=>[scene.audioPlan?.environmentDirection,scene.environment]).join(' '),
    effects:context.flatMap(shot=>[...shot.soundCues,shot.intent]).join(' '),
    transitions:[...context.map(shot=>shot.audioTransitionGuidance),...scenes.map(scene=>scene.transitionIntent)].join(' ')
   },
   [direction.title,direction.creativeIntent,...scenes.flatMap(scene=>[scene.emotion,scene.audioIntent]),...context.map(shot=>shot.intent)].join(' '),
   duration,(workspace?.audioTracks??[]).filter(t=>t.directionId===direction.id).map(t=>Reflect.get(t,'catalogId')),hasSpeech
 ):[];
 const reusable=asked&&!empty&&!scanning&&!suggestions.length?library.items.filter(item=>canReuseLibraryContent(item,'audio')):[];
 const ownedIds=reusable.length?storyAudioRecommendations(direction,attachScope,role,reusable):[];
 const picks=[
   ...suggestions.map(({asset,reason,draft})=><div key={'shared:'+asset.id}><small>{draft?'Local preview · Unreviewed':'Audio Library'} · {reason}</small>{sharedRow(asset)}</div>),
   ...ownedIds.map(id=>reusable.find(item=>item.id===id)).map(item=>item&&<div key={'owned:'+item.id}><small>My audio · Title match · {role}</small>{ownedRow(item)}</div>)
 ];
 return <div id={panelId} className="ah-library-panel" hidden={!open}>{open&&<>
  {player.element}
  <nav aria-label="Audio catalog categories" className="ah-categories">
   {AUDIO_CATALOG_CATEGORIES.map(([id,label])=>{
    const Icon=categoryIcons[id];
    return <button key={id} type="button" aria-pressed={category===id} onClick={()=>selectCategory(id)}>
      <Icon size={14}/><span>{label}</span><small>{counts?counts[id]??0:'…'}</small>
    </button>
   })}
  </nav>
  <div className="ah-find">
   <button type="button" aria-pressed={all} onClick={()=>selectCategory('all')}>All audio</button>
   <div className="ah-query"><Search size={14}/><input type="search" aria-label="Search audio" maxLength={160} placeholder="Search audio…" value={search} onChange={event=>setSearch(event.target.value)}/></div>
   <button type="button" className="ah-suggest" title="Suggest from approved story guidance" aria-pressed={asked} disabled={empty||loading||library.loading||library.paging||(!ranked.length&&!library.items.length)} onClick={()=>setAsked(value=>!value)}><Sparkles size={14}/>{asked?'Hide':'Suggest'}</button>
  </div>
  {asked&&!empty&&<section className="ah-picks" aria-label="Suggested audio">
   <div role="status"><Sparkles size={14}/>{scanning?'Finding matches…':picks.length?'Suggested audio':'No suitable match. Try another category or search.'}</div>
   {partial&&<small>Some pages could not load. Showing current page matches only.</small>}
   {picks}
  </section>}
  <details className="ah-placement">
   <summary><SlidersHorizontal size={14}/>Placement
    <small>{empty?'Select a scene or shot':summary+' · '+(spans.length>1?(duration/1000).toFixed(2)+'s selected':formatStoryRange(selectedRange.startFrame,selectedRange.endFrame-selectedRange.startFrame,rate))}</small>
    <ChevronDown size={14}/>
   </summary>
   <div className="ah-placement-body">
    <div className="ah-play-mode" role="group" aria-label="Audio continuity">
     {([
      ['continue',Play,'Continue','Continue playback across selected shots'],
      ['restart',RotateCcw,'Restart','Restart at each shot'],
      ['custom',Timer,'Offset','Custom source offset']
     ] as const).map(([id,Icon,label,hint])=><button type="button" key={id} title={hint} aria-label={hint}
       aria-pressed={continuity===id} onClick={()=>setContinuity(id)}><Icon size={13} aria-hidden="true"/>{label}</button>)}
    </div>
    {(continuity==='custom'||(!all&&(role==='effects'||choices.length>0)))&&<div className="ah-config">
     {continuity==='custom'&&<label>Source offset (s)<input aria-label="Audio source offset seconds" type="number" min="0" max="36000" step=".1" value={offset} onChange={event=>setOffset(Number(event.target.value))}/></label>}
    {!all&&role==='effects'&&<label>Start after (frames)<input type="number" min={0} max={selectedRange.endFrame-selectedRange.startFrame-1} value={delay} onChange={e=>setDelay(Number(e.target.value))}/></label>}
    {!all&&choices.length>0&&<label>Track action<select value={replace} onChange={e=>setReplace(e.target.value)}><option value="">Add a track</option>{choices.map(t=><option key={t.id} value={t.id}>Replace {role} · {formatStoryRange(t.startFrame,t.endFrame-t.startFrame,rate)}</option>)}</select></label>}
    </div>}
    {!all&&role!=='effects'&&<div className="ah-flags">
     <button type="button" aria-pressed={repeat} onClick={()=>setRepeat(!repeat)} title="Loop only recordings verified for looping">
      <Repeat size={13}/>Loop if verified
     </button>
     {role==='music'&&<label className="ah-tick"><input type="checkbox" checked={instrumental} onChange={event=>setInstrumental(event.target.checked)}/>Reviewed as instrumental</label>}
    </div>}
    <div className="ah-targets">
     <details className="ah-shot-picker">
      <summary aria-label="Apply to specific scenes"><Layers size={14}/>Scenes
       <span>{selectedScenes.map(scene=>scene.title+(scene.partial?' (partial)':'')).join(', ')||'None'}</span>
       <b>{selectedScenes.length}/{sceneOptions.length}</b><ChevronDown size={13}/>
      </summary>
      <div className="ah-target-list">{sceneOptions.map((scene,index)=><label key={scene.id} className="ah-tick">
       <input type="checkbox" checked={scene.checked} ref={input=>{if(input)input.indeterminate=scene.partial}}
        onChange={event=>toggle(scene.shots,event.target.checked)}/>
       <small>{String(index+1).padStart(2,'0')}</small>{scene.title}
      </label>)}</div>
     </details>
     <details className="ah-shot-picker">
      <summary aria-label="Apply to specific shots"><Clapperboard size={14}/>Shots
       <span>{direction.shots.filter(shot=>shotIds.includes(shot.id)).map(shot=>shot.title).join(', ')||'None'}</span>
       <b>{shotIds.length}/{direction.timeline.tracks[0].items.length}</b><ChevronDown size={13}/>
      </summary>
      <div className="ah-target-list">{direction.timeline.tracks[0].items.map((item,index)=><label key={item.id} className="ah-tick">
       <input type="checkbox" checked={shotIds.includes(item.binding.shot.id)} onChange={event=>toggle([item.binding.shot.id],event.target.checked)}/>
       <small>{String(index+1).padStart(2,'0')}</small>{direction.shots.find(shot=>shot.id===item.binding.shot.id)?.title}
      </label>)}</div>
     </details>
    </div>
    {spans.length>1&&continuity!=='restart'&&role!=='effects'&&!all&&<small>Playback pauses in gaps and resumes at the next selection.</small>}
    <div className="ah-target-actions">
     {!isDefault&&<button type="button" onClick={()=>setSelection(undefined)}><RotateCcw size={12}/>Reset to {scope.kind==='story'?'full story':scope.kind}</button>}
     {!empty&&<button type="button" onClick={()=>setSelection([])}>Clear selection</button>}
    </div>
   </div>
  </details>
  <section className="ah-results" aria-label="Shared Audio Library" aria-busy={loading}>
   {loading&&<Skeleton className="h-10 w-full"/>}
   {warning&&<StoryEngineNotice>{warning}</StoryEngineNotice>}
   {!loading&&!warning&&!ranked.length&&<p className="text-xs text-muted-foreground">{query?'No matching audio.':'No available tracks in this category.'}</p>}
   {ranked.filter(entry=>!suggestions.some(pick=>pick.asset.id===entry.asset.id)).map(({asset})=>sharedRow(asset))}
   {(more||page>1)&&<div className="flex justify-between"><button type="button" disabled={page===1} onClick={()=>setPage(page-1)}>Previous</button><button type="button" disabled={!more} onClick={()=>setPage(page+1)}>Next</button></div>}
  </section>
  <details className="ah-extra"><summary><ChevronDown size={14}/>My audio · {role}</summary>
  {library.error&&<StoryEngineNotice>{library.error}<button type="button" onClick={library.refresh}>Retry</button></StoryEngineNotice>}
  {library.loading?<Skeleton className="h-20 w-full"/>:<div className="space-y-2">{library.items.filter(item=>!ownedIds.includes(item.id)).map(ownedRow)}{ownedIds.length>0&&ownedIds.length===library.items.length&&<small>All matches shown above.</small>}{!library.items.length&&!library.error&&<EmptyState compact title="No saved audio" description="Add an owned recording to your media library or choose a bundled track."/>}</div>}
  <div className="flex gap-3 text-xs text-sky-400">{library.hasPrevious&&<button disabled={library.paging} type="button" onClick={()=>void library.loadPage('previous')}>Earlier recordings</button>}{library.hasMore&&<button disabled={library.paging} type="button" onClick={()=>void library.loadPage('next')}>{library.paging?'Loading…':'Load more audio'}</button>}</div>
  </details>
  {(all||category==='music')&&<details className="ah-extra"><summary><ChevronDown size={14}/>Bundled music</summary>
  {catalogError&&<StoryEngineNotice>{catalogError}<button type="button" onClick={()=>setAttempt(value=>value+1)}>Retry catalog</button></StoryEngineNotice>}
  {!!catalogItems.length&&<div className="space-y-2">{catalogItems.map(item=><LibraryAudioRow key={item.id} item={item} transport={player} actions={<button type="button" className="shrink-0 text-xs text-sky-400" disabled={empty||!onCommand} onClick={()=>onCommand?.({operation:'catalog',...placement,role:'music',catalogId:catalog.find(value=>'catalog:'+value.id===item.id)?.catalogId})}>Use audio</button>}/>)}</div>}
  </details>}
 </>}</div>;
}
