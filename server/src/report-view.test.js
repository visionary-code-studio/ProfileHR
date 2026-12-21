const test=require('node:test'),assert=require('node:assert/strict');const {render}=require('../public/report-view');const {buildIntelligence}=require('./intelligence');
test('report rendering includes full score, triage, evidence and PDF on any plan',()=>{
 const report=buildIntelligence({target:{platform:'linkedin',url:'https://www.linkedin.com/in/a'},input:{name:'Example',headline:'Engineer',linkedinSkills:['SQL']}});const html=render(report);for(const label of ['Weight','Strong Signals','Missing Information','Evidence register','Print / Save PDF'])assert.ok(html.includes(label));
});
test('untrusted report content and dangerous links never become executable markup',()=>{
 const html=render({candidate:{name:'<img src=x onerror=alert(1)>'},profileUrl:'javascript:alert(1)',summary:'<script>bad()</script>',limitations:[]});assert.ok(!html.includes('<script>'));assert.ok(!html.includes('href="javascript:'));assert.ok(html.includes('&lt;img'));
});
