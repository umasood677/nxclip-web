/** Compare against the authored source attribute, not HTMLMediaElement.src,
 * which the browser expands to an absolute URL. Reassigning src interrupts playback. */
export function setPreviewAudioSource(audio:Pick<HTMLAudioElement,'getAttribute'|'setAttribute'>,url:string):boolean{
 if(audio.getAttribute('src')===url)return false;
 audio.setAttribute('src',url);
 return true;
}
