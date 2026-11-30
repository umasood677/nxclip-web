import {editManualTimeline,type ManualTimeline} from './manualTimeline';
import {clipTransitionPlan,clipSourcesAtFrame} from '@/lib/storyCore/contracts/clip-transitions';
export interface BeatCandidate {timeMs:number;strength:number}
/** Energy-onset peaks, not a fabricated BPM grid. Return no beats for silence. */
export function detectAudioBeats(samples:Float32Array,sampleRate:number):BeatCandidate[]{
 if(!Number.isFinite(sampleRate)||sampleRate<8000||samples.length/sampleRate>900)throw Error('Choose audio shorter than 15 minutes.');
 const hop=Math.round(sampleRate*.01),window=Math.round(sampleRate*.025),energy:number[]=[];
 for(let i=0;i+window<samples.length;i+=hop){let sum=0;for(let j=0;j<window;j++)sum+=samples[i+j]**2;energy.push(Math.sqrt(sum/window));}
 const onset=energy.map((v,i)=>Math.max(0,v-(energy[i-3]??v)));const max=Math.max(0,...onset);if(max<.005)return [];
 const candidates:BeatCandidate[]=[];
 for(let i=3;i<onset.length-3;i++){
  const local=onset.slice(Math.max(0,i-30),i+1),mean=local.reduce((a,b)=>a+b,0)/local.length;
  if(onset[i]<max*.14||onset[i]<mean*1.8||onset[i]<onset[i-1]||onset[i]<=onset[i+1])continue;
  const row={timeMs:i*hop/sampleRate*1000,strength:onset[i]/max},last=candidates.at(-1);
  if(last&&row.timeMs-last.timeMs<180){if(row.strength>last.strength)candidates[candidates.length-1]=row;}else candidates.push(row);
 }
 return candidates;
}
/** Roll the paired trims only on explicit acceptance; total length/order stay fixed. */
export function alignJunctionToBeat(state:ManualTimeline,index:number,outputTimeMs:number,bounds:Record<string,number>,speed=1):ManualTimeline{
 const plan=clipTransitionPlan(state.sources,state.transitions),join=plan.joins[index];if(!join||!Number.isFinite(outputTimeMs)||speed<=0)throw Error('Select a valid clip junction.');
 if(plan.joins.some(j=>j.durationFrames&&!j.preserveDuration))throw Error('Beat alignment requires duration-preserving transitions.');
 const delta=(Math.round(outputTimeMs*speed*30/1000)-join.offsetFrame)*1000/30;
 const next=structuredClone(state),left=next.sources[index],right=next.sources[index+1];left.outMs+=delta;right.inMs+=delta;
 if(left.outMs>(bounds[left.contentId]??state.sources[index].outMs)+.001||right.inMs<0||left.outMs-left.inMs<200||right.outMs-right.inMs<200)throw Error('Not enough source footage for this beat. Choose another beat or keep this cut.');
 const checked=clipTransitionPlan(next.sources,next.transitions);if(checked.durationFrames!==plan.durationFrames||checked.joins.some((j,i)=>j.durationFrames!==plan.joins[i].durationFrames))throw Error('This beat would shorten an effect or change the sequence length.');return next;
}
export interface FrameEvidence {width:number;height:number;pixels:Uint8ClampedArray}
export function matchFrameScore(a:FrameEvidence,b:FrameEvidence):{score:number;position:number;composition:number;colour:number}{
 const describe=(frame:FrameEvidence)=>{const {pixels,width,height}=frame;let sx=0,sy=0,total=0;const grid=Array(16).fill(0) as number[],colour=Array(12).fill(0) as number[];
  for(let y=1;y<height-1;y++)for(let x=1;x<width-1;x++){const i=(y*width+x)*4,l=(pixels[i]+pixels[i+1]+pixels[i+2])/3,prior=(pixels[i-4]+pixels[i-3]+pixels[i-2])/3,edge=Math.abs(l-prior);sx+=x/width*edge;sy+=y/height*edge;total+=edge;grid[Math.min(15,Math.floor(y/height*4)*4+Math.floor(x/width*4))]+=edge;for(let c=0;c<3;c++)colour[c*4+Math.min(3,Math.floor(pixels[i+c]/64))]++;}
  const n=width*height;return {x:sx/(total||1),y:sy/(total||1),grid:grid.map(v=>v/(total||1)),colour:colour.map(v=>v/n)};
 };
 const x=describe(a),y=describe(b),position=Math.max(0,1-Math.hypot(x.x-y.x,x.y-y.y)),composition=Math.max(0,1-x.grid.reduce((n,v,i)=>n+Math.abs(v-y.grid[i]),0)/2),colour=Math.max(0,1-x.colour.reduce((n,v,i)=>n+Math.abs(v-y.colour[i]),0)/6);
 return {score:Math.round((position*.35+composition*.4+colour*.25)*100),position,composition,colour};
}
export function trackRegion(frames:FrameEvidence[],seed:{x:number;y:number;size:number}):{at:number;points:Array<{x:number;y:number}>}[]{
 if(frames.length<2||frames.length>4)throw Error('Tracking needs two to four frames.');let cx=seed.x,cy=seed.y;const radius=Math.max(.05,Math.min(.22,seed.size*.25));let prior=frames[0];
 const track=frames.map((frame,index)=>{
  if(index){let best=Infinity,nextX=cx,nextY=cy,second=Infinity;
   for(let dy=-5;dy<=5;dy++)for(let dx=-5;dx<=5;dx++){const nx=cx+dx/frame.width,ny=cy+dy/frame.height;if(nx<radius||nx>1-radius||ny<radius||ny>1-radius)continue;let diff=0,count=0;
    for(let y=-4;y<=4;y++)for(let x=-4;x<=4;x++){const ax=Math.round((cx+x*radius/4)*prior.width),ay=Math.round((cy+y*radius/4)*prior.height),bx=Math.round((nx+x*radius/4)*frame.width),by=Math.round((ny+y*radius/4)*frame.height);if(ax<0||ay<0||ax>=prior.width||ay>=prior.height||bx<0||by<0||bx>=frame.width||by>=frame.height)continue;for(let c=0;c<3;c++){diff+=Math.abs(prior.pixels[(ay*prior.width+ax)*4+c]-frame.pixels[(by*frame.width+bx)*4+c]);count++;}}
    const error=diff/Math.max(1,count);if(error<best){second=best;best=error;nextX=nx;nextY=ny;}else second=Math.min(second,error);
   }
   if(best>45||second-best<.03)throw Error('Tracking is uncertain. Choose a more textured region or use a manual mask.');cx=nextX;cy=nextY;
  }
  prior=frame;
  return {at:index/(frames.length-1),points:Array.from({length:8},(_,i)=>{const angle=i*Math.PI/4;return {x:Math.max(0,Math.min(1,cx+radius*Math.cos(angle))),y:Math.max(0,Math.min(1,cy+radius*Math.sin(angle)))};})};
 });return track;
}

/** Coarse frame-to-frame edge-centroid displacement, with no identity inference. */
export function motionMatchScore(a0:FrameEvidence,a1:FrameEvidence,b0:FrameEvidence,b1:FrameEvidence):number {
 const center=(frame:FrameEvidence)=>{let sx=0,sy=0,total=0;for(let y=1;y<frame.height-1;y++)for(let x=1;x<frame.width-1;x++){const i=(y*frame.width+x)*4,w=Math.abs(frame.pixels[i]-frame.pixels[i-4]);sx+=x/frame.width*w;sy+=y/frame.height*w;total+=w;}return {x:sx/(total||1),y:sy/(total||1)};};
 const a=center(a0),b=center(a1),c=center(b0),d=center(b1);return Math.max(0,1-Math.hypot((b.x-a.x)-(d.x-c.x),(b.y-a.y)-(d.y-c.y))*5);
}

export function splitAtMeasuredBeat(state:ManualTimeline,outputTimeMs:number,newId:string,speed=1):ManualTimeline {
 if(!Number.isFinite(outputTimeMs)||!Number.isFinite(speed)||speed<=0)throw Error('Choose a valid beat.');
 const plan=clipTransitionPlan(state.sources,state.transitions),frame=Math.round(outputTimeMs*speed*30/1000);
 if(plan.joins.some(join=>Math.abs(join.offsetFrame-frame)<2))throw Error('A cut already exists at this beat.');
 const active=clipSourcesAtFrame(plan,frame).at(-1);if(!active)throw Error('This beat is outside the sequence.');
 const next=editManualTimeline(state,{type:'split',id:state.sources[active.index].instanceId,atMs:active.sourceTimeMs,newId});
 if(clipTransitionPlan(next.sources,next.transitions).durationFrames!==plan.durationFrames)throw Error('This beat conflicts with an existing transition.');return next;
}
