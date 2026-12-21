const test=require('node:test'),assert=require('node:assert/strict'),jwt=require('jsonwebtoken');
const {createAuthenticator,issueSession}=require('./security');const {validateRuntime}=require('./runtime-config');
const user={id:'fixture',organizationId:'org',sessionVersion:1};
function request(token,method='GET',path='/api/me'){return {method,path,get:()=>`Bearer ${token}`};}
async function auth(db,req){let status=200,next=false;const res={status:n=>(status=n,res),json:()=>{}};await createAuthenticator(()=>db)(req,res,e=>{if(e)throw e;next=true;});return {status,next};}
test('JWT verification rejects expired, wrong issuer and pre-reset sessions',async()=>{
 const previous=process.env.JWT_SECRET;process.env.JWT_SECRET='test-only-session-secret-at-least-32-characters';
 try{const db={user:{findUnique:async()=>user}};assert.equal((await auth(db,request(issueSession(user)))).status,200);
 for(const token of [issueSession({...user,sessionVersion:0}),jwt.sign({sub:user.id},process.env.JWT_SECRET,{issuer:'wrong'}),jwt.sign({sub:user.id},process.env.JWT_SECRET,{issuer:'profilehr',expiresIn:-1})])assert.equal((await auth(db,request(token))).status,401);
 }finally{if(previous===undefined)delete process.env.JWT_SECRET;else process.env.JWT_SECRET=previous;}
});
test('revoked and transferred keys fail; active keys cannot administer billing or users',async()=>{
 let key={id:'key',organizationId:'org',user,revokedAt:null};const db={apiKey:{findUnique:async()=>key,update:async()=>{}}};
 assert.equal((await auth(db,request('ph_live_fixture','POST','/api/analyses'))).status,200);
 assert.equal((await auth(db,request('ph_live_fixture','POST','/api/billing/checkout'))).status,403);
 key={...key,revokedAt:new Date()};assert.equal((await auth(db,request('ph_live_fixture'))).status,401);
 key={...key,revokedAt:null,organizationId:'another'};assert.equal((await auth(db,request('ph_live_fixture'))).status,401);
});
test('production rejects local reset mode and plaintext origin',()=>{
 const values={NODE_ENV:'production',DATABASE_URL:'test',JWT_SECRET:'fixture-long-secret-12345678901234567890',WEB_ORIGIN:'https://example.com',PASSWORD_RESET_LOCAL_LINK:'false'};const env=k=>values[k]||'';
 assert.doesNotThrow(()=>validateRuntime(env));values.PASSWORD_RESET_LOCAL_LINK='true';assert.throws(()=>validateRuntime(env));values.PASSWORD_RESET_LOCAL_LINK='false';values.WEB_ORIGIN='http://example.com';assert.throws(()=>validateRuntime(env));values.WEB_ORIGIN='';assert.throws(()=>validateRuntime(env),/WEB_ORIGIN must be set/);
});
test('cookie sessions enforce write origin and remain usable for same-origin requests',async()=>{
 const previous=process.env.JWT_SECRET,origin=process.env.WEB_ORIGIN;process.env.JWT_SECRET='test-only-session-secret-at-least-32-characters';process.env.WEB_ORIGIN='https://example.com';
 try {const token=issueSession(user),db={user:{findUnique:async()=>user}},req={method:'POST',path:'/api/analyses',get:n=>n==='cookie'?`profilehr_session=${token}`:n==='origin'?'https://evil.example':''};assert.equal((await auth(db,req)).status,403);req.get=n=>n==='cookie'?`profilehr_session=${token}`:n==='origin'?'https://example.com':'';assert.equal((await auth(db,req)).status,200);}
 finally {if(previous===undefined)delete process.env.JWT_SECRET;else process.env.JWT_SECRET=previous;if(origin===undefined)delete process.env.WEB_ORIGIN;else process.env.WEB_ORIGIN=origin;}
});
