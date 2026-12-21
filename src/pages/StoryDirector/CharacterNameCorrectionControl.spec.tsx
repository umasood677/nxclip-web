import React from 'react';
import test from 'node:test';
import assert from 'node:assert/strict';
import {renderToStaticMarkup} from 'react-dom/server';
import {createStoryExample} from '@/lib/storyCore/contracts/planning-lifecycle';
import {prepareCharacterNameCorrection} from './characterNameCorrection';
import {CharacterNameCorrectionControl} from './CharacterNameCorrectionControl';

function story(){const doc=createStoryExample('beauty');doc.bible.characters=[{id:'existing-character',name:'Elara',description:'The existing protagonist.',references:[]}];return doc;}
test('a visible free name-change control is available without a prompt or creative objective',()=>{
 const html=renderToStaticMarkup(<CharacterNameCorrectionControl story={story()} disabled={false} onReview={()=>{throw Error('Rendering never applies or charges');}}/>);
 assert.ok(html.includes('Change character name'));assert.ok(html.includes('No AI charge'));assert.ok(html.includes('aria-expanded="false"'));assert.ok(!html.includes('disabled'));
});
test('direct name review uses the selected canonical character independently of prompt grammar',()=>{
 const doc=story(),change=prepareCharacterNameCorrection(doc,'existing-character','ZOE');
 assert.equal(change.before,'Elara');assert.equal(change.after,'ZOE');assert.equal(change.characterId,'existing-character');
 assert.throws(()=>prepareCharacterNameCorrection(doc,'wrong-character','ZOE'),/Choose an existing/);
 assert.throws(()=>prepareCharacterNameCorrection(doc,'existing-character','Elara'),/different/);
 assert.throws(()=>prepareCharacterNameCorrection(doc,'existing-character',''),/Enter a name/);
 doc.bible.characters.push({id:'second',name:'ZOE',description:'A different person.',references:[]});
 assert.throws(()=>prepareCharacterNameCorrection(doc,'existing-character','ZOE'),/already uses/);
});
