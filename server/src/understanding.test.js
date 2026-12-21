const test = require('node:test'), assert = require('node:assert/strict');
const { understandRepository, understandLinkedIn, mentions } = require('./understanding');
const { enrichWithGemini } = require('./gemini');
test('repository facts and inferred architecture remain distinct', () => {
  const r = understandRepository({ url:'https://github.com/a/b', description:'An issue tracker', language:'JavaScript', readme:'Setup instructions', files:[{ name:'package.json', text:'{"dependencies":{"react":"1","express":"1"}}' }] });
  assert.equal(r.inferences.length,1); assert.ok(r.inferences[0].evidence.every(id => r.facts.some(f => f.id === id))); assert.equal(r.complexity.level,'unassessed');
});
test('listed skills are not competencies; experience and education are separately cited', () => {
  const r = understandLinkedIn({ linkedinSkills:['React','Docker'], experienceText:'Built React interfaces', education:'Studied SQL' });
  assert.equal(r.skillEvidence.find(s => s.skill === 'Docker').evidence.length,0);
  assert.deepEqual(r.skillEvidence.find(s => s.skill === 'React').evidence,['linkedin-experienceText']);
  assert.equal(mentions('Django','Go'),false); assert.equal(mentions('JavaScript','Java'),false);
});
test('AI is opt-in and does not transmit LinkedIn information', async () => {
  let calls=0; const options={ env:{ AI_ENABLED:'true',GEMINI_API_KEY:'test-only' }, fetchImpl:async()=>{calls++;throw Error();} };
  await enrichWithGemini({platform:'linkedin'},true,options);await enrichWithGemini({platform:'github'},false,options);assert.equal(calls,0);
});
test('AI rejects invented evidence references and falls back explicitly', async () => {
  const report={ platform:'github',repositories:[{facts:[{id:'known',text:'React dependency',type:'dependency'}]}] };
  const out=await enrichWithGemini(report,true,{env:{ AI_ENABLED:'true',GEMINI_API_KEY:'test-only' },fetchImpl:async()=>({ok:true,json:async()=>({candidates:[{content:{parts:[{text:'{"insights":[{"text":"Unverified","evidence":["invented"]}]}'}]}}]})})});
  assert.equal(out.ai.status,'unavailable');
});
