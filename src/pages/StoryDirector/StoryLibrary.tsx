import {StoryEngineNotice} from './StoryEngineNotice';
import {useEffect,useState} from 'react';
import {useSearchParams} from 'react-router-dom';
import {ArrowLeft,ArrowRight,Clapperboard,Search} from 'lucide-react';
import {contentApi} from '@/services/apiClient';
import {Button} from '@/components/ui/button';
import {Skeleton} from '@/components/ui/skeleton';
import {EmptyState} from '@/components/common/EmptyState';
import {PRODUCTION_STYLES} from '@/lib/storyCore/contracts/production-style';
import {StoryLibraryCard} from './StoryLibraryCard';
import './storyEngine.home.css';
import './storyLibrary.aspect.css';
type Result=Awaited<ReturnType<typeof contentApi.storyDirector.library>>;
export default function StoryLibrary(){
 const [query,setQuery]=useSearchParams(),[result,setResult]=useState<Result>(),[loading,setLoading]=useState(true),[error,setError]=useState(false),[epoch,setEpoch]=useState(0),[deleting,setDeleting]=useState(false),[notice,setNotice]=useState('');
 const [search,setSearch]=useState(query.get('search')??'');
 const key=query.toString();
 const update=(name:string,value:string)=>setQuery(previous=>{const next=new URLSearchParams(previous);if(value)next.set(name,value);else next.delete(name);if(name!=='page')next.delete('page');return next;});
 useEffect(()=>{let alive=true;setLoading(true);setError(false);const params=new URLSearchParams(key);params.set('limit','24');void contentApi.storyDirector.library(params).then(value=>{if(alive)setResult(value);}).catch(()=>{if(alive)setError(true);}).finally(()=>{if(alive)setLoading(false);});return()=>{alive=false;};},[key,epoch]);
 useEffect(()=>{setSearch(query.get('search')??'');},[key,query]);
 return <section className="se-library-page" aria-label="My Stories">

  <div className="se-library-controls"><form onSubmit={event=>{event.preventDefault();update('search',search.trim());}}><Search size={16}/><input aria-label="Search stories" placeholder="Search your stories…" value={search} onChange={event=>setSearch(event.target.value)}/><Button variant="ghost" type="submit" size="sm">Search</Button></form><select aria-label="Production stage" value={query.get('stage')??''} onChange={event=>update('stage',event.target.value)}><option value="">All stages</option><option value="story">Story planning</option><option value="directions">Creative Directions</option><option value="storyboard">Visual Storyboard</option><option value="production">Animation Production</option><option value="review">Production Review</option></select><select aria-label="Story type" value={query.get('creationMode')??''} onChange={event=>update('creationMode',event.target.value)}><option value="">All story types</option><option value="original">Original Story</option><option value="product">Product Story</option><option value="image">Image to Story</option></select><select aria-label="Production style" value={query.get('style')??''} onChange={event=>update('style',event.target.value)}><option value="">All styles</option>{PRODUCTION_STYLES.map(style=><option key={style.id} value={style.id}>{style.label}</option>)}</select><select aria-label="Sort stories" value={query.get('sort')??'recent'} onChange={event=>update('sort',event.target.value)}><option value="recent">Recent activity</option><option value="created">Creation date</option><option value="title">Title</option></select></div>
  {notice&&<StoryEngineNotice>{notice}</StoryEngineNotice>}
  {loading?<div className="se-story-grid se-library-grid">{Array.from({length:8},(_,index)=><Skeleton key={index} className="se-library-card-skeleton h-[330px] w-full rounded-xl"/>)}</div>:error?<div className="se-load-error" role="alert"><span>Your stories couldn’t load.</span><Button variant="outline" onClick={()=>setEpoch(value=>value+1)}>Try again</Button></div>:!result?.items.length?<EmptyState compact icon={Clapperboard} title={key?'No matching stories':'Your first story starts here'} description={key?'Try another search or filter.':'Create a story to start your cinematic library.'}/>:<div className="se-story-grid se-library-grid">{result.items.map(story=><StoryLibraryCard key={story.id} story={story} deleting={deleting} onDelete={()=>{if(deleting)return;setDeleting(true);setNotice('');void contentApi.storyDirector.delete(story.id,story.version).then(()=>{setNotice('Story deleted. Uploaded media is kept.');if(result.items.length===1&&result.page>1)update('page',String(result.page-1));else setEpoch(value=>value+1);}).catch(()=>setNotice('The story could not be deleted. Refresh the list and try again.')).finally(()=>setDeleting(false));}}/>)}</div>}
  {!loading&&!error&&<footer className="se-library-pagination"><span>{result?.total??0} {(result?.total??0)===1?'story':'stories'}</span><div><Button variant="outline" disabled={(result?.page??1)<=1} onClick={()=>update('page',String((result?.page??1)-1))}><ArrowLeft size={14}/>Previous</Button><span>Page {result?.page??1}</span><Button variant="outline" disabled={!result?.hasMore} onClick={()=>update('page',String((result?.page??1)+1))}>Next<ArrowRight size={14}/></Button></div></footer>}
 </section>;
}
