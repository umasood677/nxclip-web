import type {MasterStoryDraft} from '@/lib/storyCore/contracts/planning';
import type {StoryProductionWorkspace} from '@/lib/storyCore/contracts/production';
import {contentApi} from '@/services/apiClient';

type Context={board:StoryProductionWorkspace;documents:MasterStoryDraft[]};
type Reader={productionGet:(id:string)=>Promise<StoryProductionWorkspace|null>;get:(id:string)=>Promise<{document:MasterStoryDraft}>};

/** Draft story IDs have no persisted Master Story and must not be probed for production. */
export function createSavedStoryProductionReader(api:Reader){
 const pending=new Map<string,Promise<Context|null>>();
 return (master:Pick<MasterStoryDraft,'id'|'ownerId'>,persisted:boolean):Promise<Context|null>=>{
  if(!persisted)return Promise.resolve(null);
  const key=master.ownerId+':'+master.id,existing=pending.get(key);
  if(existing)return existing;
  const read=(async()=>{
   const board=await api.productionGet(master.id);
   if(!board)return null;
   const versions=await Promise.all(board.directions.map(ref=>api.get(ref.id)));
   return {board,documents:versions.map(value=>value.document)};
  })();
  pending.set(key,read);
  void read.finally(()=>{if(pending.get(key)===read)pending.delete(key);}).catch(()=>{});
  return read;
 };
}

export const readSavedStoryProduction=createSavedStoryProductionReader(contentApi.storyDirector);
