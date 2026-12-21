import {test} from 'node:test';
import assert from 'node:assert/strict';
import {refinementCostSummary,refinementUsd} from './refinementCostSummary';
test('counts seven images in one quote group and preserves the full planning precision',()=>{const result=refinementCostSummary([{estimatedCostUsd:.093645}],[{estimatedCostUsd:.28,shots:Array(7).fill({})}]);assert.equal(result.imageCount,7);assert.equal(refinementUsd(result.planningCost),'$0.093645');assert.equal(refinementUsd(result.artworkCost),'$0.2800');assert.equal(refinementUsd(result.total),'$0.373645');});
test('supports concept quotes and a planning-only estimate without inventing images',()=>{assert.equal(refinementCostSummary([{estimatedCostUsd:.01}],[{estimatedCostUsd:.04}]).imageCount,1);const planning=refinementCostSummary([{estimatedCostUsd:.01}],[]);assert.equal(planning.imageCount,0);assert.equal(planning.artworkCost,0);assert.equal(refinementUsd(planning.total),'$0.0100');});
