import { useEffect, useRef } from 'react';
import { toast } from 'sonner';
import { adStudioApi } from '@/services/apiClient';
import { audioGainAtTime, type TimedAudioTrack } from '@/lib/storyCore/contracts/audio';

/** Reuses saved authorized references; keeps audio instances stable across playhead ticks. */
export function useMotionAudio(id: string, tracks: TimedAudioTrack[], timeMs: number, playing: boolean) {
  const audio = useRef(new Map<string, {element:HTMLAudioElement;gain?:GainNode}>());
  const context = useRef<AudioContext | null>(null);
  const warned = useRef(false);
  const signature = tracks.map(t => `${t.id}:${t.storageKey ?? ''}`).join('|');
  useEffect(() => {
    let cancelled = false;
    const instances = audio.current;
    for (const {element,gain} of instances.values()) {element.pause();gain?.disconnect();}
    instances.clear();
    if (id && tracks.some(t => !t.muted)) {
      void adStudioApi.getAnimatedAudioReferences(id).then(result => {
        if (cancelled) return;
        for (const reference of result.items) {const element=new Audio();element.crossOrigin='anonymous';element.src=reference.url;instances.set(reference.id,{element});}
      }).catch(() => { if (!cancelled) toast.error('Audio preview unavailable. Save and check the audio references before export.'); });
    }
    return () => {
      cancelled = true;
      for (const {element,gain} of instances.values()) { element.pause();gain?.disconnect();element.removeAttribute('src');element.load(); }
      instances.clear();
    };
    // Timing and gain updates use the existing instances in the synchronization effect.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [id, signature]);
  useEffect(() => {
    for (const track of tracks) {
      const instance = audio.current.get(track.id);
      if (!instance) continue;
      const {element}=instance;
      if (playing && !instance.gain) {
        context.current ??= new AudioContext();
        const source=context.current.createMediaElementSource(element);
        instance.gain=context.current.createGain();
        source.connect(instance.gain).connect(context.current.destination);
      }
      if(playing && context.current?.state==='suspended')void context.current.resume();
      const active = playing && !track.muted && timeMs >= track.startMs && timeMs < track.endMs;
      element.volume = 1;
      if(instance.gain)instance.gain.gain.value=audioGainAtTime(track,timeMs);
      const target = Math.max(0, (timeMs - track.startMs) / 1000);
      if (Math.abs(element.currentTime - target) > 0.08) element.currentTime = target;
      if (active && element.paused) void element.play().catch(() => {if(!warned.current){warned.current=true;toast.error('Use Play to enable audio preview.');}});
      else if (!active) element.pause();
    }
  }, [tracks, timeMs, playing]);
  useEffect(()=>()=>{void context.current?.close();context.current=null;},[]);
}
