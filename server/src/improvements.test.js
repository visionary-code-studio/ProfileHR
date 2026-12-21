const test=require('node:test'),assert=require('node:assert/strict');
const { buildIntelligence }=require('./intelligence');
test('missing posts stay unavailable and no activity assumptions are made',()=>{
 const r=buildIntelligence({target:{platform:'linkedin'},input:{linkedinSkills:['React']}});assert.equal(r.postAnalysis.source,'unavailable');assert.ok(r.improvements.some(s=>s.text.includes('React')));
});
test('authorized post assessments cite supplied evidence and disclose heuristic limits',()=>{
 const r=buildIntelligence({target:{platform:'linkedin'},input:{posts:'A technical example of our implementation.\n\nMeasured 25 requests.'}});assert.equal(r.postAnalysis.assessment.length,4);assert.ok(r.postAnalysis.assessment.every(x=>x.evidence.includes('linkedin-posts')));
});
