type Callbacks={active:(id:string|null)=>void;progress:(percent:number)=>void;loading:(value:boolean)=>void;error:(message:string)=>void};
/** Library auditions use a separate audible level; they never change the clip mix. */
export function createMusicAudition(callbacks:Callbacks,createAudio:(url:string)=>HTMLAudioElement=url=>new Audio(url)){
 let current:HTMLAudioElement|null=null,loadTimer:ReturnType<typeof setTimeout>|undefined;
 const stop=()=>{
  if(loadTimer)clearTimeout(loadTimer);loadTimer=undefined;
  const audio=current;current=null;
  if(audio){audio.onplaying=null;audio.ontimeupdate=null;audio.onended=null;audio.onerror=null;audio.pause();audio.removeAttribute('src');audio.load();}
  callbacks.active(null);callbacks.loading(false);callbacks.progress(0);
 };
 const play=(id:string,url:string)=>{
  stop();const audio=createAudio(url);current=audio;audio.volume=.75;audio.muted=false;audio.preload='auto';
  callbacks.active(id);callbacks.loading(true);
  const fail=(message:string)=>{if(current!==audio)return;stop();callbacks.error(message);};
  audio.onplaying=()=>{if(current!==audio)return;if(loadTimer)clearTimeout(loadTimer);loadTimer=undefined;callbacks.loading(false);};
  audio.ontimeupdate=()=>{if(current!==audio)return;if(audio.currentTime>=15){stop();return;}callbacks.progress(Math.min(100,audio.currentTime/15*100));};
  audio.onended=()=>{if(current===audio)stop();};
  audio.onerror=()=>fail('This track could not load. Check your connection and try Preview again.');
  loadTimer=setTimeout(()=>fail('The track is taking too long to load. Please try Preview again.'),20000);
  // Invoke play in the click handler, before the user gesture expires.
  try{void audio.play().catch(error=>{if(current!==audio)return;fail(error?.name==='NotAllowedError'?'Your browser blocked playback. Click Preview again.':'This track could not play. Please try again.');});}
  catch{fail('This track could not play. Please try again.');}
 };
 return {play,stop};
}
