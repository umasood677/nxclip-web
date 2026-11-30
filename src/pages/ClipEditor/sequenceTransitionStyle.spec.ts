import {test} from 'node:test';
import assert from 'node:assert/strict';
import {sequenceTransitionStyle} from './sequenceTransitionStyle';
test('crossfade and dissolve blend incoming with outgoing instead of dipping to black',()=>{for(const type of ['crossfade','fade','dissolve']){assert.equal(sequenceTransitionStyle(type,0).opacity,0);assert.equal(sequenceTransitionStyle(type,.5).opacity,.5);assert.equal(sequenceTransitionStyle(type,1).opacity,1);}});
test('wipe and slide reveal the incoming picture over the outgoing picture',()=>{assert.equal(sequenceTransitionStyle('wipe',.5).clipPath,'inset(0 50% 0 0)');assert.equal(sequenceTransitionStyle('slide',.5).transform,'translateY(50%)');});
test('flash finishes cleanly and cut never invents a black frame',()=>{assert.equal(sequenceTransitionStyle('flash',1).filter,'brightness(1)');assert.equal(sequenceTransitionStyle('cut',0).opacity,1);assert.equal(sequenceTransitionStyle('crossfade',2).opacity,1);});
