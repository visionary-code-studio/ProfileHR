const test=require('node:test'),assert=require('node:assert/strict');const {matchJob,normalizeJob}=require('./matching');
test('required skills count twice, listed skills stay unknown, aliases normalize',()=>{
 const r=matchJob({platform:'github',evidence:[],skillEvidence:[{skill:'React',evidence:['r1']},{skill:'Docker',evidence:[]},{skill:'Node.js',evidence:['r2']}]},{title:'Developer',description:'Build tools',requiredSkills:['react','Docker'],preferredSkills:['nodejs']});
 assert.equal(r.matchScore,60);assert.deepEqual(r.missingSkills,['Docker']);assert.equal(r.confidence,'low');assert.ok(r.recommendation.includes('contribution'));
});
test('unknown evidence never becomes a rejection and invalid jobs fail before retrieval',()=>{
 assert.throws(()=>normalizeJob({title:'x',description:'',requiredSkills:[]}),/required skill/);
 const r=matchJob({platform:'linkedin',evidence:[],skillEvidence:[]},{title:'Engineer',description:'',requiredSkills:['Java']});assert.equal(r.confidence,'unavailable');assert.ok(r.recommendation.includes('Insufficient evidence'));
});
