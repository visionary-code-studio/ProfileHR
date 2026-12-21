const test=require('node:test'),assert=require('node:assert/strict'),express=require('express');
const {mountIndependent}=require('./independent');const {buildIntelligence}=require('./intelligence');const {saveReport}=require('./report-store');
function database() {
  const rows=[];let used=0;
  const db={report:{findUnique:async({where})=>rows.find(r=>r.organizationId===where.organizationId_requestKey.organizationId && r.requestKey===where.organizationId_requestKey.requestKey),findFirst:async({where})=>rows.find(r=>r.id===where.id && r.organizationId===where.organizationId),findMany:async({where})=>rows.filter(r=>r.organizationId===where.organizationId),create:async({data})=>{const row={id:`report-${rows.length}`,...data};rows.push(row);return row;},deleteMany:async({where})=>{const i=rows.findIndex(r=>r.id===where.id&&r.organizationId===where.organizationId);if(i<0)return {count:0};rows.splice(i,1);return {count:1};}},subscription:{findFirst:async()=>null},usageCounter:{upsert:async()=>({id:'usage'}),updateMany:async({where})=>used<where.reportsUsed.lt?(used++,{count:1}):{count:0}}};
  db.$transaction=async fn=>{const before=used,length=rows.length;try{return await fn(db);}catch(e){used=before;rows.length=length;throw e;}};
  return {db,rows,used:()=>used,setUsed:n=>{used=n;}};
}
test('HTTP independent workflows isolate platforms, tenants and duplicate quota effects',async()=>{
  const {db,used}=database(),app=express();app.use(express.json());let githubCalls=0;
  const gh=async()=>{githubCalls++;return {name:'Example',repositories:[],languages:[]};};
  mountIndependent(app,{prisma:db,authenticate:(req,_res,next)=>{req.user={id:'user',organizationId:req.get('x-test-tenant') || 'a'};next();},fetchGithub:gh,fetchRepository:gh,getUsagePayload:async()=>({used:used(),remaining:10-used()}),retentionDays:180,buildIntelligence});
  app.use((err,_req,res,_next)=>res.status(err.status || 500).json({error:err.message}));const server=app.listen(0,'127.0.0.1');await new Promise(r=>server.once('listening',r));const base=`http://127.0.0.1:${server.address().port}`;
  const post=body=>fetch(base+'/api/analyses',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify(body)});
  try{
    const input={profileUrl:'https://www.linkedin.com/in/example',requestId:'linkedin-request-123',processingBasisConfirmed:true,dataSource:'candidate-provided',linkedinData:{headline:'Engineer',skills:['React']}};
    let response=await post(input);assert.equal(response.status,201);const result=await response.json();assert.equal(result.report.github,undefined);assert.equal(githubCalls,0);assert.equal(used(),1);
    response=await post(input);assert.equal(response.status,200);assert.equal(used(),1);
    response=await post({...input,linkedinData:{headline:'Changed'}});assert.equal(response.status,409);
    response=await fetch(base+`/api/reports/${result.reportId}`,{headers:{'x-test-tenant':'b'}});assert.equal(response.status,404);
    response=await fetch(base+`/api/reports/${result.reportId}`,{method:'DELETE',headers:{'x-test-tenant':'b'}});assert.equal(response.status,404);
    response=await post({...input,requestId:'github-request-1234',profileUrl:'https://github.com/example',linkedinData:undefined});assert.equal(response.status,201);assert.equal(githubCalls,1);const g=await response.json();assert.equal(g.report.linkedin,undefined);
    response=await post({...input,requestId:'empty-request-1234',linkedinData:{}});assert.equal(response.status,422);assert.equal(used(),2);
    response=await post({...input,githubUrl:'https://github.com/a',linkedinUrl:'https://www.linkedin.com/in/a'});assert.equal(response.status,400);
  }finally{await new Promise(r=>server.close(r));}
});
test('quota exhaustion rejects persistence and rolls back usage',async()=>{
 const fixture=database();fixture.setUsed(10);await assert.rejects(saveReport(fixture.db,{organizationId:'a',source:'github-profile',report:{}}),e=>e.status===402);assert.equal(fixture.rows.length,0);assert.equal(fixture.used(),10);
});
test('transaction conflicts retry before reporting success',async()=>{
 const fixture=database(),transaction=fixture.db.$transaction;let attempts=0;fixture.db.$transaction=async(fn,opts)=>{assert.equal(opts.isolationLevel,'Serializable');if(attempts++===0)throw Object.assign(Error(),{code:'P2034'});return transaction(fn);};await saveReport(fixture.db,{organizationId:'a',source:'github-profile',report:{}});assert.equal(attempts,2);assert.equal(fixture.used(),1);
});
