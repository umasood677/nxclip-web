export function createPreviewScrubber(onSeek:(seconds:number)=>void,ready:()=>boolean,schedule:(callback:()=>void)=>number,cancelFrame:(id:number)=>void){
 let frame=0,pending:number|undefined,last:number|undefined;
 const tick=()=>{frame=0;if(pending===undefined)return;if(!ready()){frame=schedule(tick);return;}const value=pending;pending=undefined;if(value!==last){last=value;onSeek(value);}};
 return {queue(value:number){if(!Number.isFinite(value))return;pending=value;if(!frame)frame=schedule(tick);},flush(value:number){if(frame)cancelFrame(frame);frame=0;pending=undefined;if(Number.isFinite(value)&&value!==last){last=value;onSeek(value);}},cancel(){if(frame)cancelFrame(frame);frame=0;pending=undefined;}};
}
