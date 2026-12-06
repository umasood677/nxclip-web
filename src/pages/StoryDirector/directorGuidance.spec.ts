import {test} from 'node:test';
import assert from 'node:assert/strict';
import {refinementMayAffectArtwork,resolveRefinementIntent} from '@/lib/storyCore/contracts/refinement-policy';
import {DIRECTOR_GUIDANCE,toggleDirectorGuidance} from './directorGuidance';

test('selecting Pacing keeps a timing-only request free of unnecessary artwork authorization',()=>{
 const scope={kind:'scene' as const,id:'selected-scene'};
 const instruction='Pacing. '+toggleDirectorGuidance('', 'Pacing',false);
 assert.equal(refinementMayAffectArtwork(instruction,scope),false);
 assert.ok(resolveRefinementIntent(instruction,scope).allowedProperties.includes('pacing'));
 assert.equal(toggleDirectorGuidance(DIRECTOR_GUIDANCE.Pacing,'Pacing',true),'');
});
