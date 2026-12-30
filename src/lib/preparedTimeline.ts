import type {TimelineIR,TimelineItem,TimelineAsset} from './storyCore/contracts/model';
import {createTransitionCanvas} from './transitionCanvas';
import {applyEasing} from './storyCore/contracts/motion-evaluate';

export type PreviewState={buffering?:boolean;phase:'preparing'|'ready'|'playing'|'paused'|'failed';prepared:number;total:number;frame:number;error?:string};
type Media=HTMLVideoElement|HTMLAudioElement|HTMLImageElement;
type Entry={item:TimelineItem;asset:TimelineAsset;media:Media;first?:HTMLCanvasElement;last?:HTMLCanvasElement};
/** Document revisions/text are not media revisions. Keep decoder identity tied
 * to executable picture/audio content, not a narration editor's save counter. */
export function previewMediaIdentity(timeline:TimelineIR){return JSON.stringify([timeline.output,timeline.assets,timeline.tracks,timeline.transitions]);}
export function previewPictureIdentity(timeline:TimelineIR){const pictures=timeline.tracks.filter(track=>track.kind!=='audio').map(track=>({...track,items:track.items.map(item=>({...item,audio:undefined}))})),ids=new Set(pictures.flatMap(track=>track.items.map(item=>item.assetId)));return JSON.stringify([timeline.output,timeline.assets.filter(asset=>ids.has(asset.id)),pictures,timeline.transitions]);}
/** Mix changes update retained decoders in place; do not interrupt the picture clock. */
export function previewPlacementIdentity(timeline:TimelineIR){return JSON.stringify([timeline.output,timeline.assets,timeline.tracks.map(track=>({...track,items:track.items.map(item=>({...item,audio:undefined}))})),timeline.transitions]);}
const clamp=(value:number,min:number,max:number)=>Math.max(min,Math.min(max,value));
export function previewSourceTime(item:TimelineItem,frame:number,fps:number,sourceFps=fps){
 const speed=(item.sourceDurationFrames??item.durationFrames)/item.durationFrames;
 return ((item.sourceInFrame??0)+clamp(frame-item.startFrame,0,Math.max(0,item.durationFrames-1))*speed)/sourceFps;
}
export function previewAudioGain(item:TimelineItem,frame:number){
 if(frame<item.startFrame||frame>=item.startFrame+item.durationFrames||item.audio?.muted)return 0;
 const spec=item.audio;if(!spec)return 1;
 const relative=frame-item.startFrame,remaining=item.durationFrames-relative;
 const envelope=spec.gainEnvelope?.find(value=>frame>=value.startFrame&&frame<value.endFrame)?.gain??1;
 return clamp(spec.gain*envelope*Math.min(1,spec.fadeInFrames?relative/spec.fadeInFrames:1,spec.fadeOutFrames?remaining/spec.fadeOutFrames:1),0,1);
}
export function previewTransition(timeline:TimelineIR,frame:number){
 return timeline.transitions.find(join=>{const start=join.atFrame-(join.preserveDuration?Math.floor(join.durationFrames/2):0);return join.type!=='cut'&&join.durationFrames>0&&frame>=start&&frame<start+join.durationFrames;});
}
export function previewProperty(item:TimelineItem,property:TimelineItem['keyframes'][number]['property'],frame:number,fallback:number){
 const keys=item.keyframes.filter(key=>key.property===property);if(!keys.length)return fallback;
 if(frame<=keys[0].frame)return keys[0].value;const last=keys[keys.length-1];if(frame>=last.frame)return last.value;
 const index=keys.findIndex(key=>key.frame>frame),a=keys[index-1],b=keys[index];
 return a.value+(b.value-a.value)*(a.easing==='step'?0:applyEasing((frame-a.frame)/(b.frame-a.frame),a.easing));
}
async function bounded<T>(values:T[],work:(value:T)=>Promise<void>,concurrency=3){let next=0;await Promise.all(Array.from({length:Math.min(concurrency,values.length)},async()=>{while(next<values.length)await work(values[next++]);}));}
function mediaReady(media:HTMLMediaElement,signal:AbortSignal){
 return new Promise<void>((resolve,reject)=>{
  const done=(error?:Error)=>{clearTimeout(timer);for(const name of ['loadeddata','canplay','seeked'])media.removeEventListener(name,check);media.removeEventListener('error',fail);signal.removeEventListener('abort',abort);if(error)reject(error);else resolve();};
  const check=()=>{if(media.readyState>=2&&!media.seeking)done();};
  const fail=()=>done(Error('Saved media could not be decoded.'));
  const abort=()=>done(new DOMException('Preview preparation superseded','AbortError'));
  const timer=setTimeout(()=>done(Error('Saved media preparation timed out. Retry preview preparation.')),45000);
  for(const name of ['loadeddata','canplay','seeked'])media.addEventListener(name,check);
  media.addEventListener('error',fail);signal.addEventListener('abort',abort,{once:true});
  if(signal.aborted)abort();else check();
 });
}

/** A session owns its decoded media, authenticated blob cache, canvas and master clock.
 * It survives monitor/fullscreen switches; no network or React commit occurs at cuts. */
export class PreparedTimeline {
 readonly surface=document.createElement('div');
 readonly canvas=document.createElement('canvas');
 readonly mediaHost=document.createElement('div');
 private cache=new Map<string,{url?:string;bytes:number;promise:Promise<string>}>();
 private entries:Entry[]=[];
 private timeline?:TimelineIR;
 private identity='';
 private transition?:ReturnType<typeof createTransitionCanvas>;
 private transitionSurface=document.createElement('canvas');
 private stages=[document.createElement('canvas'),document.createElement('canvas')];
 private controller=new AbortController();
 private fetchController=new AbortController();
 private generation=0;
 private seekEpoch=0;
 private disposed=false;
 private frame=0;
 private anchor=0;
 private animation=0;
 private playing=false;
 private preparing=true;
 private starved=false;
 private starvedAt=0;
 private muted=false;
 private monitorGain=1;
 private diagnostics=false;
 private metrics={prepareMs:0,starts:0,firstTickMs:0,elapsedMs:0,stalls:0,bufferMs:0,frames:0,maxTickMs:0,pairedSamples:0,maxClockGapMs:0};
 private playStart=0;
 private lastTick=0;
 private stalledAt=0;
 private baseline=0;
 private dropped(){
  let total=0,seen=false;
  for(const {media} of this.entries)if(media instanceof HTMLVideoElement&&media.getVideoPlaybackQuality){
   seen=true;total+=media.getVideoPlaybackQuality().droppedVideoFrames;
  }
  return seen?total:null;
 }
 playbackStats(){
  const dropped=this.dropped();
  return {...this.metrics,preparations:this.generation,dropped:dropped===null?null:dropped-this.baseline};
 }
 private samplePlayback(current:Entry|undefined){
  const now=performance.now(),m=this.metrics;
  if(!this.lastTick)m.firstTickMs=Math.round(now-this.playStart);
  else m.maxTickMs=Math.max(m.maxTickMs,Math.round(now-this.lastTick));
  this.lastTick=now;m.frames++;m.elapsedMs=Math.round(now-this.playStart);
  if(this.starved&&!this.stalledAt){m.stalls++;this.stalledAt=now;}
  if(!this.starved&&this.stalledAt){m.bufferMs+=Math.round(now-this.stalledAt);this.stalledAt=0;}
  if(!current||!(current.media instanceof HTMLVideoElement)||current.media.paused||current.media.seeking)return;
  const visual=current.media.currentTime-this.sourceTime(current);
  for(const entry of this.entries){
   const media=entry.media;
   if(!(media instanceof HTMLAudioElement)||media.paused||media.muted||media.seeking||media.volume===0)continue;
   m.pairedSamples++;
   m.maxClockGapMs=Math.max(m.maxClockGapMs,Math.round(Math.abs(visual-(media.currentTime-this.sourceTime(entry)))*1000));
  }
 }
 setMonitorGain(value:number){this.monitorGain=clamp(value,0,1);void this.sync(false);}
 private lastReport=0;
 private stopFrame?:number;
 private state:PreviewState={phase:'preparing',prepared:0,total:0,frame:0};
 constructor(private url:(asset:TimelineAsset)=>string,private report:(state:PreviewState)=>void){
  this.canvas.className='pw-prepared-canvas';this.canvas.setAttribute('aria-label','Prepared story timeline');
  this.surface.className='pw-prepared-surface';this.surface.append(this.mediaHost,this.canvas);
  this.mediaHost.setAttribute('aria-hidden','true');this.mediaHost.dataset.previewMedia='true';
 }
 mount(host:HTMLElement){
  if(this.surface.parentElement===host)return;
  const target=host as HTMLElement&{moveBefore?:(node:Node,reference:Node|null)=>void};
  if(this.surface.parentElement&&target.moveBefore)target.moveBefore(this.surface,null);
  else {const resume=this.playing;this.pause();host.append(this.surface);if(resume)void this.play();}
 }
 sourceInfo(id:string){
  const video=this.entries.find(entry=>entry.item.id===id)?.media;
  if(video instanceof HTMLVideoElement&&Number.isFinite(video.duration))return {url:video.src,duration:video.duration};
 }
 private emit(patch:Partial<PreviewState>){this.state={...this.state,...patch,buffering:this.starved,frame:this.frame};this.report(this.state);}
 private async blob(asset:TimelineAsset){
  const key=JSON.stringify(asset.source);let entry=this.cache.get(key);
  if(!entry){
   const record={bytes:0,promise:Promise.resolve(''),url:undefined as string|undefined};
   record.promise=(async()=>{
    const response=await fetch(this.url(asset),{credentials:'same-origin',signal:this.fetchController.signal});
    if(!response.ok)throw Error(`Saved ${asset.mediaType} could not load (${response.status}).`);
    const blob=await response.blob();record.bytes=blob.size;
    if([...this.cache.values()].reduce((sum,value)=>sum+value.bytes,0)>384*1024*1024)throw Error('This preview exceeds the local 384 MB media budget.');
    if(this.disposed||this.cache.get(key)!==record)throw new DOMException('Preview closed or superseded','AbortError');
    record.url=URL.createObjectURL(blob);return record.url;
   })().catch(error=>{if(this.cache.get(key)===record)this.cache.delete(key);throw error;});entry=record;this.cache.set(key,record);
  }
  return entry.promise;
 }
 async prepare(timeline:TimelineIR){
  const identity=previewMediaIdentity(timeline);
  if(identity===this.identity&&this.state.phase!=='failed'){this.timeline=timeline;return;}
  if(this.timeline&&!this.preparing&&this.state.phase!=='failed'&&previewPlacementIdentity(timeline)===previewPlacementIdentity(this.timeline)){
   this.identity=identity;this.timeline=timeline;for(const entry of this.entries)entry.item=timeline.tracks.flatMap(track=>track.items).find(item=>item.id===entry.item.id)!;await this.sync(false);return;
  }
  const pictureCount=timeline.tracks.filter(track=>track.kind!=='audio').flatMap(track=>track.items.filter(item=>item.assetId&&item.visible!==false)).length;
  const retainPictures=!!this.timeline&&pictureCount>0&&this.entries.filter(entry=>entry.asset.mediaType!=='audio').length===pictureCount&&this.state.phase!=='failed'&&previewPictureIdentity(timeline)===previewPictureIdentity(this.timeline);
  const prepareStart=performance.now();
  this.diagnostics=typeof location!=='undefined'&&location.hostname==='localhost'&&new URLSearchParams(location.search).has('reviewStats');
  const generation=++this.generation;this.pause();this.preparing=true;this.controller.abort();this.controller=new AbortController();const signal=this.controller.signal;
  if(retainPictures){for(const media of this.mediaHost.querySelectorAll('audio'))this.releaseMedia(media);this.entries=this.entries.filter(value=>value.asset.mediaType!=='audio');for(const entry of this.entries){entry.item=timeline.tracks.flatMap(track=>track.items).find(item=>item.id===entry.item.id)!;entry.asset=timeline.assets.find(asset=>asset.id===entry.item.assetId)!;}}
  else {if(this.entries.length)this.draw(true);this.clearEntries();}
  this.identity=identity;this.timeline=timeline;this.frame=clamp(this.frame,0,timeline.output.durationFrames);
  const retained=new Set(timeline.assets.map(asset=>JSON.stringify(asset.source)));
  for(const [key,value]of this.cache)if(!retained.has(key)){if(value.url)URL.revokeObjectURL(value.url);this.cache.delete(key);}
  const width=Math.min(640,timeline.output.width),height=Math.round(width*timeline.output.height/timeline.output.width);
  if(this.canvas.width!==width)this.canvas.width=width;if(this.canvas.height!==height)this.canvas.height=height;
  if(this.transitionSurface.width!==width)this.transitionSurface.width=width;if(this.transitionSurface.height!==height)this.transitionSurface.height=height;
  const allItems=timeline.tracks.flatMap(track=>track.items.filter(item=>item.assetId&&item.visible!==false)),retainedIds=new Set(this.entries.map(entry=>entry.item.id)),items=allItems.filter(item=>!retainedIds.has(item.id));
  this.emit({phase:'preparing',prepared:this.entries.length,total:allItems.length,error:undefined});let prepared=this.entries.length;
  try{
   if(!allItems.length)throw Error('The timeline has no preview media.');
   await bounded(items,async item=>{
    if(signal.aborted)throw new DOMException('Preview superseded','AbortError');
    const asset=timeline.assets.find(value=>value.id===item.assetId);if(!asset)throw Error('Timeline media reference is missing.');
    const src=await this.blob(asset);if(signal.aborted)throw new DOMException('Preview superseded','AbortError');
    let media:Media,first:HTMLCanvasElement|undefined,last:HTMLCanvasElement|undefined;
    if(asset.mediaType==='image'){const image=new Image();image.src=src;await image.decode();media=image;}
    else{
     const element=document.createElement(asset.mediaType==='audio'?'audio':'video');element.preload='auto';element.src=src;
     if(element instanceof HTMLVideoElement){element.playsInline=true;element.style.visibility='hidden';}
     element.dataset.previewItem=item.id;this.mediaHost.append(element);
     await mediaReady(element,signal);
     const fps=this.sourceFps(asset),end=((item.sourceInFrame??0)+(item.sourceDurationFrames??item.durationFrames))/fps;
     if(!Number.isFinite(element.duration)||element.duration+1/fps<end)throw Error('Saved media is shorter than its timeline trim. Review its timing.');
     const capture=()=>{const video=element as HTMLVideoElement,surface=document.createElement('canvas');surface.width=Math.min(this.canvas.width,video.videoWidth);surface.height=Math.round(surface.width*video.videoHeight/video.videoWidth);surface.getContext('2d')!.drawImage(video,0,0,surface.width,surface.height);return surface;};
     if(element instanceof HTMLVideoElement){element.currentTime=Math.max(0,end-1/fps);await mediaReady(element,signal);last=capture();}
     element.currentTime=(item.sourceInFrame??0)/fps;await mediaReady(element,signal);if(element instanceof HTMLVideoElement)first=capture();media=element;
    }
    if(signal.aborted){if(media instanceof HTMLMediaElement)media.remove();return;}
    this.entries.push({item,asset,media,first,last});this.emit({prepared:++prepared});
   });
   if(signal.aborted||generation!==this.generation)return;
   // Compile the configured shared export kernels before enabling playback.
   if(timeline.transitions.some(join=>join.type!=='cut'&&join.durationFrames)){
    this.transition??=createTransitionCanvas(this.transitionSurface);
    for(const join of timeline.transitions.filter(join=>join.type!=='cut'&&join.durationFrames)){
     const a=this.entries.find(entry=>entry.item.id===join.fromItemId),b=this.entries.find(entry=>entry.item.id===join.toItemId);
     if(!a||!b)throw Error('A configured transition is missing its media.');
     this.transition.draw(this.picture(a,0),this.picture(b,1),0,join.type,join);
    }
   }
   this.preparing=false;
   if(retainPictures){for(const entry of this.entries.filter(value=>value.asset.mediaType==='audio')){const media=entry.media as HTMLAudioElement;media.currentTime=this.sourceTime(entry);await mediaReady(media,signal);}await this.sync(false);this.draw();}
   else await this.seek(this.frame);
   if(!signal.aborted&&generation===this.generation&&this.state.phase!=='failed'){this.metrics.prepareMs=Math.round(performance.now()-prepareStart);this.emit({phase:'ready'});}
  }catch(error){if(!signal.aborted&&generation===this.generation){this.controller.abort();this.clearEntries();this.fail(error);}}
 }
 private fps(){const rate=this.timeline!.output.frameRate;return rate.numerator/rate.denominator;}
 private sourceFps(asset:TimelineAsset){const rate=asset.frameRate??this.timeline!.output.frameRate;return rate.numerator/rate.denominator;}
 // Reuse the decoded trim frame. Drawing a thumbnail must never seek the live decoder.
 drawThumbnail(itemId:string,target:HTMLCanvasElement){
  const entry=this.entries.find(value=>value.item.id===itemId);
  const source=entry?.first??(entry?.media instanceof HTMLImageElement?entry.media:undefined);
  if(!source)return;
  target.width=200;target.height=Math.round(200*source.height/source.width);
  target.getContext('2d')?.drawImage(source,0,0,target.width,target.height);
 }
 setMuted(value:boolean){this.muted=value;this.sync(false);}
 private fail(error:unknown){this.pause();this.emit({phase:'failed',error:error instanceof Error?error.message:'Preview preparation failed.'});}
 async seek(frame:number){
  if(!this.timeline)return;const epoch=++this.seekEpoch,signal=this.controller.signal;this.pause();this.frame=clamp(frame,0,this.timeline.output.durationFrames);if(this.preparing)return;this.emit({phase:'preparing'});
  try{await Promise.all(this.entries.map(async entry=>{if(entry.media instanceof HTMLMediaElement){const target=this.sourceTime(entry);if(Math.abs(entry.media.currentTime-target)>1/this.fps())entry.media.currentTime=target;await mediaReady(entry.media,signal);}}));
   if(!signal.aborted&&epoch===this.seekEpoch){void this.sync(false);this.draw();this.emit({phase:'paused'});}
  }catch(error){if(!signal.aborted&&epoch===this.seekEpoch)this.fail(error);}
 }
 async play(stopFrame?:number){
  if(!this.timeline||!['ready','paused'].includes(this.state.phase))return;
  if(this.frame>=this.timeline.output.durationFrames)await this.seek(0);
  if(this.state.phase==='failed')return;
  if(this.diagnostics){
   this.metrics={prepareMs:this.metrics.prepareMs,starts:this.metrics.starts+1,firstTickMs:0,elapsedMs:0,stalls:0,bufferMs:0,frames:0,maxTickMs:0,pairedSamples:0,maxClockGapMs:0};
   this.baseline=this.dropped()??0;this.playStart=performance.now();this.lastTick=this.stalledAt=0;
  }
  this.stopFrame=stopFrame;this.playing=true;
  try{await this.sync(true);if(!this.playing)return;this.anchor=performance.now()-this.frame/this.fps()*1000;this.emit({phase:'playing'});this.animation=requestAnimationFrame(this.tick);}catch(error){if(this.playing)this.fail(error);}
 }
 pause(){this.playing=false;cancelAnimationFrame(this.animation);for(const entry of this.entries)if(entry.media instanceof HTMLMediaElement)entry.media.pause();if(this.state.phase==='playing')this.emit({phase:'paused'});}
 toggle(){if(this.playing)this.pause();else void this.play();}
 private sourceTime(entry:Entry){const seconds=previewSourceTime(entry.item,this.frame,this.fps(),this.sourceFps(entry.asset));return entry.media instanceof HTMLMediaElement?Math.min(seconds,Math.max(0,entry.media.duration-1/this.sourceFps(entry.asset))):seconds;}
 private pictures(frame:number){
  if(!this.timeline)return [];
  const join=previewTransition(this.timeline,frame),ids=join?[join.fromItemId,join.toItemId]:[];
  return this.entries.filter(entry=>entry.asset.mediaType!=='audio'&&(ids.length?ids.includes(entry.item.id):frame>=entry.item.startFrame&&frame<entry.item.startFrame+entry.item.durationFrames));
 }
 private async sync(start:boolean){
  if(!this.timeline)return;
  const pictures=this.pictures(Math.min(this.frame,this.timeline.output.durationFrames-1)),promises:Promise<void>[]=[],join=previewTransition(this.timeline,this.frame);
  for(const entry of this.entries){
   const media=entry.media;if(!(media instanceof HTMLMediaElement))continue;
   const inside=this.frame>=entry.item.startFrame&&this.frame<entry.item.startFrame+entry.item.durationFrames;
   const visible=pictures.includes(entry),active=inside&&(visible||entry.asset.mediaType==='audio');
   if(media instanceof HTMLVideoElement){const visibility=active?'visible':'hidden';if(media.style.visibility!==visibility)media.style.visibility=visibility;media.style.objectFit=entry.item.objectFit??'cover';}
   let volume=this.monitorGain*previewAudioGain(entry.item,this.frame);
   if(join&&!join.preserveDuration&&entry.asset.mediaType==='video'){const progress=clamp((this.frame-join.atFrame)/join.durationFrames,0,1);if(entry.item.id===join.fromItemId)volume*=1-progress;else if(entry.item.id===join.toItemId)volume*=progress;}
   const muted=this.muted||!inside;
   if(media.muted!==muted)media.muted=muted;if(Math.abs(media.volume-volume)>.001)media.volume=volume;
   const target=this.sourceTime(entry),speed=(entry.item.sourceDurationFrames??entry.item.durationFrames)/entry.item.durationFrames*this.fps()/this.sourceFps(entry.asset);
   let playbackRate=speed;
   if(active&&entry.asset.mediaType==='audio'&&!media.seeking){const drift=target-media.currentTime;if(Math.abs(drift)>.25)media.currentTime=target;else if(Math.abs(drift)>.04)playbackRate=speed*clamp(1+drift*.3,.94,1.06);}
   if(Math.abs(media.playbackRate-playbackRate)>.005)media.playbackRate=playbackRate;
   // Never seek a running decoder to chase React/wall-clock jitter. Seek only
   // when activating a retained decoder or positioning a held transition frame.
   if((visible||active)&&media.paused&&!this.playing&&Math.abs(media.currentTime-target)>1/this.fps()&&!media.seeking)media.currentTime=target;
   if(active&&this.playing&&!(this.starved&&entry.asset.mediaType==='audio')){if(media.paused){const promise=media.play();if(start)promises.push(promise);else void promise.catch(error=>{if(this.playing&&!(error instanceof DOMException&&error.name==='AbortError'))this.fail(error);});}}
   else if(!media.paused)media.pause();
  }
  await Promise.all(promises);
 }
 private tick=()=>{try{this.step();}catch(error){this.fail(error);}};
 private step(){
  if(!this.playing||!this.timeline)return;
  // One monotonic timeline clock; decoder starvation freezes that clock rather
  // than letting narration run ahead. Media clocks never accumulate cut latency.
  const current=this.entries.find(entry=>entry.asset.mediaType==='video'&&this.frame>=entry.item.startFrame&&this.frame<entry.item.startFrame+entry.item.durationFrames);
  this.starved=!!current&&current.media instanceof HTMLVideoElement&&current.media.readyState<3;
  if(this.diagnostics)this.samplePlayback(current);
  if(this.starved){this.starvedAt||=performance.now();if(performance.now()-this.starvedAt>45000)throw Error('The saved video decoder stopped responding. Retry preview preparation.');this.anchor=performance.now()-this.frame/this.fps()*1000;}
  else {this.starvedAt=0;this.frame=(performance.now()-this.anchor)*this.fps()/1000;}
  this.frame=Math.min(this.frame,this.stopFrame??this.timeline.output.durationFrames);
  const pictures=this.pictures(Math.min(this.frame,this.timeline.output.durationFrames-1));
  // A real decode interruption pauses the shared clock and every audio lane.
  if(pictures.some(entry=>entry.media instanceof HTMLVideoElement&&entry.media.error)){this.fail(Error('Prepared video decoding was interrupted. Retry preview preparation.'));return;}
  void this.sync(false);this.draw();
  if(this.frame>=(this.stopFrame??this.timeline.output.durationFrames)){this.pause();this.emit({phase:'paused'});return;}
  if(performance.now()-this.lastReport>200){this.lastReport=performance.now();this.emit({phase:'playing'});}
  this.animation=requestAnimationFrame(this.tick);
 }
 private picture(entry:Entry,index:number){
  const stage=this.stages[index];if(stage.width!==this.canvas.width)stage.width=this.canvas.width;if(stage.height!==this.canvas.height)stage.height=this.canvas.height;
  const held=this.frame<entry.item.startFrame?entry.first:this.frame>=entry.item.startFrame+entry.item.durationFrames?entry.last:undefined;
  const ctx=stage.getContext('2d')!,image=(held??entry.media) as HTMLVideoElement&HTMLImageElement&HTMLCanvasElement;
  const width=image.videoWidth||image.naturalWidth||image.width,height=image.videoHeight||image.naturalHeight||image.height;
  if(!width||!height)return stage;
  const fit=entry.item.objectFit??'cover',scale=fit==='contain'?Math.min(stage.width/width,stage.height/height):Math.max(stage.width/width,stage.height/height);
  ctx.fillStyle=this.timeline?.output.backgroundColor??'#000';ctx.fillRect(0,0,stage.width,stage.height);
  const transform=entry.item.transform,frame=clamp(this.frame,entry.item.startFrame,entry.item.startFrame+entry.item.durationFrames-1),ratio=stage.width/this.timeline!.output.width;
  const property=(name:TimelineItem['keyframes'][number]['property'],fallback:number)=>previewProperty(entry.item,name,frame,fallback);
  ctx.save();ctx.globalAlpha=clamp(property('opacity',transform?.opacity??1)*property('visibility',1),0,1);
  const targetWidth=(transform?.width??this.timeline!.output.width)*ratio,targetHeight=(transform?.height??this.timeline!.output.height)*ratio;
  ctx.translate(property('x',transform?.x??0)*ratio+targetWidth/2,property('y',transform?.y??0)*ratio+targetHeight/2);
  ctx.rotate(property('rotation',transform?.rotation??0)*Math.PI/180);ctx.scale(property('scaleX',transform?.scaleX??1),property('scaleY',transform?.scaleY??1));
  if(fit==='fill')ctx.drawImage(image,-targetWidth/2,-targetHeight/2,targetWidth,targetHeight);
  else ctx.drawImage(image,-width*scale/2,-height*scale/2,width*scale,height*scale);ctx.restore();
  return stage;
 }
 private draw(forceCanvas=false){
  if(!this.timeline)return;const frame=Math.min(this.frame,this.timeline.output.durationFrames-1),pictures=this.pictures(frame),ctx=this.canvas.getContext('2d')!;
  if(!pictures.length){ctx.fillStyle=this.timeline.output.backgroundColor??'#000';ctx.fillRect(0,0,this.canvas.width,this.canvas.height);return;}
  const join=previewTransition(this.timeline,frame);
  // Native video compositing avoids a GPU→CPU→GPU copy on every ordinary frame.
  // Only actual transitions, stills and transformed pictures need the canvas.
  const simple=!forceCanvas&&!join&&pictures.length===1&&pictures[0].media instanceof HTMLVideoElement&&frame===this.frame&&!pictures[0].item.transform&&!pictures[0].item.keyframes.length;
  this.canvas.style.visibility=simple?'hidden':'visible';if(simple)return;
  if(join&&this.transition){const outgoing=pictures.find(entry=>entry.item.id===join.fromItemId),incoming=pictures.find(entry=>entry.item.id===join.toItemId);if(!outgoing||!incoming)throw Error('A transition source is missing.');
   const start=join.atFrame-(join.preserveDuration?Math.floor(join.durationFrames/2):0);
   this.transition.draw(this.picture(outgoing,0),this.picture(incoming,1),(frame-start)/join.durationFrames,join.type,join);ctx.drawImage(this.transitionSurface,0,0);
  }else ctx.drawImage(this.picture(pictures[0],0),0,0);
 }
 private releaseMedia(media:Media){if(media instanceof HTMLMediaElement){media.pause();media.removeAttribute('src');media.load();media.remove();}}
 private clearEntries(){for(const media of this.mediaHost.querySelectorAll('video,audio'))this.releaseMedia(media as HTMLMediaElement);this.entries=[];this.mediaHost.replaceChildren();}
 dispose(){this.disposed=true;this.generation++;this.pause();this.controller.abort();this.fetchController.abort();this.clearEntries();for(const value of this.cache.values())if(value.url)URL.revokeObjectURL(value.url);this.cache.clear();this.transition?.dispose();this.surface.remove();}
}
