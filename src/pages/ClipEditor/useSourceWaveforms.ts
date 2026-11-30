import {useEffect,useRef,useState} from 'react';
import {buildGatewayProxyUrl} from '../../lib/authenticatedMediaUrl';
import type {SourceWaveform} from './audioWaveform';

/** Measure missing legacy audio through the existing worker; never modify the draft. */
export function useSourceWaveforms(projectId:string|undefined,sourceIds:string[],saved:Record<string,SourceWaveform>,enabled:boolean){
  const [measured,setMeasured]=useState<Record<string,SourceWaveform>>({});
  const [status,setStatus]=useState<Record<string,'loading'|'error'>>({});
  const [retry,setRetry]=useState(0);
  const savedRef=useRef(saved);savedRef.current=saved;
  const ids=JSON.stringify([...new Set(sourceIds)].sort());
  useEffect(()=>{setMeasured({});setStatus({});},[projectId]);
  useEffect(()=>{
    if(!projectId||!enabled)return;
    const controller=new AbortController();
    void(async()=>{
      for(const sourceId of JSON.parse(ids) as string[]){
        const existing=savedRef.current[sourceId];
        if(existing&&(existing.peaks.length||!existing.hasAudio))continue;
        setStatus(old=>({...old,[sourceId]:'loading'}));
        try{
          const response=await fetch(buildGatewayProxyUrl(`/content/${projectId}/source-waveform?source=${encodeURIComponent(sourceId)}`),{signal:controller.signal,cache:'no-store'});
          if(!response.ok)throw Error('Waveform unavailable');
          const data=await response.json() as SourceWaveform;
          if(typeof data.durationMs!=='number'||data.durationMs<=0||typeof data.hasAudio!=='boolean'||!Array.isArray(data.peaks)||(data.hasAudio&&data.peaks.length!==256)||!data.peaks.every(n=>typeof n==='number'&&Number.isFinite(n)&&n>=0&&n<=1))throw Error('Invalid waveform');
          if(controller.signal.aborted)return;
          setMeasured(old=>({...old,[sourceId]:data}));
          setStatus(old=>{const next={...old};delete next[sourceId];return next;});
        }catch{
          if(controller.signal.aborted)return;
          setStatus(old=>({...old,[sourceId]:'error'}));
        }
      }
    })();
    return()=>controller.abort();
  },[projectId,ids,enabled,retry]);
  const waveforms={...saved,...measured};
  return {waveforms,status,retry:()=>setRetry(n=>n+1)};
}
