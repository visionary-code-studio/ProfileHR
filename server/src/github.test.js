const test=require('node:test'),assert=require('node:assert/strict');const {createGithubClient}=require('./github');
test('repository requests stay on GitHub public REST API and retrieve bounded document evidence',async()=>{
 const paths=[];const client=createGithubClient({token:'',fetchImpl:async url=>{paths.push(url);let body={};if(url.endsWith('/repos/demo/project'))body={name:'project',full_name:'demo/project',html_url:'https://github.com/demo/project',language:'JavaScript',owner:{login:'demo',type:'User'}};else if(url.endsWith('/readme'))body={encoding:'base64',size:5,content:Buffer.from('Setup').toString('base64')};else if(url.endsWith('/contents'))body=[{name:'package.json',type:'file'}];else body={encoding:'base64',size:2,content:Buffer.from('{}').toString('base64')};return new Response(JSON.stringify(body));}});
 const result=await client.repository({username:'demo',repository:'project'});assert.equal(result.repositories[0].readme,'Setup');assert.equal(result.repositories[0].files[0].name,'package.json');assert.ok(paths.every(p=>p.startsWith('https://api.github.com/')));
});
test('GitHub unavailable responses do not silently become empty profiles',async()=>{
 const client=createGithubClient({fetchImpl:async()=>new Response('{}',{status:403})});await assert.rejects(client.profile('example'),e=>e.status===429);
});
test('public-only filter rejects private repository even with configured token',async()=>{
 const client=createGithubClient({fetchImpl:async()=>new Response(JSON.stringify({private:true}))});await assert.rejects(client.repository({username:'demo',repository:'secret'}),e=>e.status===422);
});
