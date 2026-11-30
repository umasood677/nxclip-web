export interface SourceWaveform {durationMs:number;hasAudio:boolean;peaks:number[]}
export function sourceWaveformsFromMedia(input:unknown):Record<string,SourceWaveform>{
  if(!Array.isArray(input))return {};
  const pairs:Array<[string,SourceWaveform]>=[];
  for(const raw of input){
    if(!raw||typeof raw!=='object')continue;
    const item=raw as {contentId?:unknown;durationMs?:unknown;hasAudio?:unknown;waveform?:unknown};
    if(typeof item.contentId!=='string'||typeof item.durationMs!=='number'||item.durationMs<=0||typeof item.hasAudio!=='boolean')continue;
    const peaks=Array.isArray(item.waveform)&&item.waveform.length===256&&item.waveform.every(value=>typeof value==='number'&&Number.isFinite(value)&&value>=0&&value<=1)?item.waveform as number[]:[];
    pairs.push([item.contentId,{durationMs:item.durationMs,hasAudio:item.hasAudio,peaks}]);
  }
  return Object.fromEntries(pairs);
}
export function waveformPath(waveform:SourceWaveform,inMs:number,outMs:number):string{
  const from=Math.max(0,Math.floor(inMs/waveform.durationMs*waveform.peaks.length));
  const to=Math.min(waveform.peaks.length,Math.ceil(outMs/waveform.durationMs*waveform.peaks.length));
  const peaks=waveform.peaks.slice(from,to);
  // Quiet recordings (for example breathing) still need a readable activity trace.
  // This is display gain only: measured peaks and exported audio remain unchanged.
  const maximum=Math.max(0,...waveform.peaks);
  const displayGain=maximum>0&&maximum<0.2?0.8/maximum:1;
  return peaks.map((raw,index)=>{const value=raw*displayGain;return `M${(index+.5)*256/peaks.length} ${50-value*48}V${50+value*48}`;}).join(' ');
}
