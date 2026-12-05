import {test} from 'node:test';
import assert from 'node:assert/strict';
import {attachComposerSource,composerContext,customDirectionCount,initialComposerInput,planningComposerInput,readComposerDraft,readComposerSources,removeComposerSource,saveComposerDraft,recoveredComposerInput,type StorySourceOption} from './storyComposerContext';
const asset=(id:string,kind:'content'|'brand-kit'|'brand-asset'='content',brandKitId?:string,assetRole?:string):StorySourceOption=>({id,title:id,mediaType:kind==='brand-kit'?'brand-kit':'image',mediaPath:kind==='content'?'/content/'+id+'/media':undefined,brandKitId,assetRole,reference:{kind,id,version:1,contentHash:'a'.repeat(64),policy:'latest'}});
function memory(){const values=new Map<string,string>();return {getItem:(key:string)=>values.get(key)??null,setItem:(key:string,value:string)=>{values.set(key,value);},removeItem:(key:string)=>{values.delete(key);}};}
test('home continuation retains complete owner-bound hybrid input without creating another project',()=>{
 const storage=memory(),image=asset('primary'),base=initialComposerInput();
 let input={...base,idea:'My original idea',title:'My title',motionDirection:'One slow reveal',protectedCopy:['Exact words'],context:{...composerContext(base,'original'),creativeControl:'custom' as const,originalIdea:'My original idea'}};
 input=attachComposerSource(input,image,[image],'character') as typeof input;saveComposerDraft('owner',input,storage,[image]);
 const continued=readComposerDraft('owner',storage)!;assert.deepEqual(continued,input);assert.equal(readComposerDraft('another-owner',storage),undefined);assert.equal(readComposerSources('owner',storage)[0].title,'primary');assert.equal('projectId' in continued,false);
 const assisted={...continued,context:{...composerContext(continued,'product'),creativeControl:'ai-assisted' as const}};assert.equal(customDirectionCount(assisted),3);assert.equal(assisted.title,'My title');assert.equal(assisted.motionDirection,'One slow reveal');assert.deepEqual(assisted.sources,input.sources);
 const clarified={...assisted,context:{...assisted.context,referenceRoles:assisted.context.referenceRoles.map(ref=>ref.role==='character'?{...ref,characterPurpose:'facial_identity' as const}:ref)}};
 const working=planningComposerInput({...clarified,idea:'My reviewed working idea'},'product');assert.equal(working.context?.originalIdea,'My original idea');assert.equal(working.idea,'My reviewed working idea');
});
test('Brand Kit selection attaches only the kit; changing it drops related assets and retains personal references',()=>{
 const one=asset('one','brand-kit'),two=asset('two','brand-kit'),product=asset('product','brand-asset','one','product_image'),model=asset('model','brand-asset','one','brand_model'),personal=asset('personal');const all=[one,two,product,model,personal];
 let input=attachComposerSource(initialComposerInput('product'),one,all);assert.equal(input.sources.length,1);
 input=attachComposerSource(input,product,all);input=attachComposerSource(input,model,all);input=attachComposerSource(input,personal,all);
 assert.equal(input.context?.referenceRoles.find(r=>r.id==='model')?.role,'character');assert.equal(input.context?.referenceRoles.find(r=>r.id==='product')?.role,'product');
 input=attachComposerSource(input,two,all);assert.deepEqual(input.sources.map(r=>r.id),['personal','two']);assert.equal(input.context?.brandKitId,'two');assert.equal(input.context?.referenceRoles.some(r=>r.id==='model'),false);
 assert.throws(()=>attachComposerSource(input,product,all),/Brand Kit/);
});
test('image/product-only input is supported while actual provider limits remain bounded',()=>{
 const images=[asset('a'),asset('b'),asset('c'),asset('d')];let input=initialComposerInput('image');
 for(const image of images.slice(0,3))input=attachComposerSource(input,image,images);
 assert.throws(()=>attachComposerSource(input,images[3],images),/3 images/);
 assert.match(planningComposerInput(input,'image').idea,/selected primary image/);assert.equal(planningComposerInput(input,'image').context?.originalIdea,'');
 const product=planningComposerInput({...input,context:composerContext(input,'product')},'product');assert.match(product.idea,/selected product/);
 input=removeComposerSource(input,images[0].reference,images);assert.equal(input.sources.length,2);assert.equal(input.context?.referenceRoles.length,2);
});
test('malformed or inaccessible browser drafts cannot break the composer',()=>{
 const storage=memory();storage.setItem('nxclip.story-composer.current.v1',JSON.stringify({owner:'owner',at:Date.now(),input:{sources:[]}}));assert.equal(readComposerDraft('owner',storage),undefined);
 const denied={getItem:()=>{throw Error('denied');}};assert.equal(readComposerDraft('owner',denied),undefined);assert.deepEqual(readComposerSources('owner',denied),[]);
});


test('AI-filled fields are distinguished from custom user settings',()=>{
 const input={...initialComposerInput(),title:'AI title',motionDirection:'AI motion',objective:'AI objective',audience:'AI audience'};
 input.context={...composerContext(input,'original'),inferredFields:['title','motionDirection','objective','audience']};assert.equal(customDirectionCount(input),0);
 input.context.inferredFields=['motionDirection','objective','audience'];assert.equal(customDirectionCount(input),1);
});

test('recovered planning replaces an unchanged draft even when quote normalization filled originalIdea',()=>{
 const draft={...initialComposerInput(),idea:'An astronaut receives a transmission.',productionStyle:{selectedId:'auto' as const}};
 const submitted=planningComposerInput(draft,'original'),filled={...submitted,title:'Echoes of Tomorrow',motionDirection:'A slow reveal'};
 assert.notDeepEqual(draft,submitted);assert.equal(recoveredComposerInput(draft,submitted,filled,'original'),filled);
 const edited={...draft,title:'My edited title'};assert.equal(recoveredComposerInput(edited,submitted,filled,'original'),edited);
 assert.equal(recoveredComposerInput(undefined,submitted,filled,'original'),filled);
});
