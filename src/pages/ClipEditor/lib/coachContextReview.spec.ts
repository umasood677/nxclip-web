import assert from 'node:assert/strict';
import { test } from 'node:test';
import { creatorContextMissesCoachNiche } from './coachContextReview';

test('Coach context hints leave empty/unspecified/generic niches alone', () => {
  assert.equal(creatorContextMissesCoachNiche('', 'Gaming'), false);
  assert.equal(creatorContextMissesCoachNiche('A thoughtful campaign'), false);
  assert.equal(creatorContextMissesCoachNiche('A thoughtful campaign', 'Digital Creator'), false);
});
test('Coach context hints are case-insensitive and respect any current niche', () => {
  assert.equal(creatorContextMissesCoachNiche('GAMING highlights', 'Gaming'), false);
  assert.equal(creatorContextMissesCoachNiche('Food recipes and cooking', 'Travel', ['Food']), false);
  assert.equal(creatorContextMissesCoachNiche('Last weekend in Istanbul', 'Gaming'), true);
});
