const test = require('node:test'), assert = require('node:assert/strict');
const { weightedScore, linkedinScore, githubScore } = require('./scoring');
const { buildIntelligence } = require('./intelligence');
test('weighted scores normalize observed dimensions and preserve missing reasons', () => {
  const s=weightedScore([{label:'Known',weight:25,score:80},{label:'Unknown',weight:75,score:null}],'test');
  assert.equal(s.score,80); assert.equal(s.coverage,25);assert.equal(s.confidence,'low');assert.deepEqual(s.missingInformation,['Unknown']);
});
test('social visibility and post recency have no influence on scores', () => {
  assert.deepEqual(linkedinScore({}),linkedinScore({linkedinFollowers:100000,linkedinConnections:9999,linkedinPostRecency:'WITHIN_30_DAYS'}));
  assert.equal(githubScore([]).score,null);
});
test('separate models produce all six triage sections with evidence IDs', () => {
  const r=buildIntelligence({target:{platform:'linkedin',kind:'profile',url:'https://www.linkedin.com/in/a'},input:{headline:'Engineer',experienceText:'Built React tools',linkedinSkills:['React','Docker']}});
  assert.equal(r.score.model,'linkedin-evidence-v1'); assert.equal(Object.keys(r.triage).length,6); assert.equal(r.github,undefined);assert.ok(r.triage.requiresVerification.some(x=>x.text.includes('Docker')));
});
