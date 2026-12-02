import assert from 'node:assert/strict';
import test from 'node:test';
import {renderToStaticMarkup} from 'react-dom/server';
import {ProductionStyleControl} from './ProductionStyleControl';
import {initialComposerInput} from './storyComposerContext';
import {PRODUCTION_STYLES} from '@/lib/storyCore/contracts/production-style';
test('all entry modes default to Auto without executing a request',()=>{for(const mode of ['original','product','image'] as const)assert.deepEqual(initialComposerInput(mode).productionStyle,{selectedId:'auto'});});
test('one shared gallery has an explicit selected state and uses only stored preview assets',()=>{const html=renderToStaticMarkup(<ProductionStyleControl variant="gallery" value={{selectedId:'animation-3d'}}/>);assert.match(html,/3D Animation/);assert.match(html,/aria-pressed="true"/);assert.match(html,/More styles/);assert.doesNotMatch(html,/<img[^>]+src="https?:|<iframe|<video/);assert.equal(PRODUCTION_STYLES.length,10);});
test('read-only inheritance shows the resolved Auto style without another selection step',()=>{const html=renderToStaticMarkup(<ProductionStyleControl variant="readonly" value={{selectedId:'auto',resolvedId:'live-action'}}/>);assert.match(html,/Live-action Realism/);assert.match(html,/AI Director resolved/);assert.doesNotMatch(html,/<button|Production styles/);});
test('unknown legacy treatment remains visible without inventing or saving a mapped style',()=>{const html=renderToStaticMarkup(<ProductionStyleControl variant="compact" legacy="Steampunk Adventure"/>);assert.match(html,/Steampunk Adventure/);assert.match(html,/retained until you choose/);assert.doesNotMatch(html,/aria-pressed="true"/);});

test('approved raster registry covers every canonical medium with valid caption-free viewports',async()=>{const {PRODUCTION_STYLE_ARTWORK}=await import('./productionStyleArtworkRegistry');assert.deepEqual(Object.keys(PRODUCTION_STYLE_ARTWORK).sort(),PRODUCTION_STYLES.map(s=>s.id).sort());for(const art of Object.values(PRODUCTION_STYLE_ARTWORK)){assert(art.x>=0&&art.y>=0&&art.width>0&&art.height>0);assert(art.x+art.width<=art.sourceWidth);assert(art.y+art.height<=art.sourceHeight);assert([1,2,3].includes(art.sheet));}});
