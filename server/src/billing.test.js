const test=require('node:test'),assert=require('node:assert/strict'),crypto=require('node:crypto');
const {verifySignature,stateUpdate,statuses,createBilling}=require('./billing');
const {plans}=require('./config');const configured={...plans,starter:{...plans.starter,razorpayPlanId:'plan_starter'}};
test('plan prices, quotas and seats match product specification',()=>{
 assert.deepEqual(Object.values(plans).map(p=>[p.pricePaise,p.quota,p.seats]),[[0,10,1],[49900,100,1],[149900,500,1],[499900,2000,5]]);
});
test('raw webhook and subscription payment signature verification uses exact bytes',()=>{
 const secret='fixture-secret',raw=Buffer.from('{ "event": "example" }'),signature=crypto.createHmac('sha256',secret).update(raw).digest('hex');assert.ok(verifySignature(raw,signature,secret));assert.ok(!verifySignature(Buffer.from('{}'),signature,secret));assert.ok(!verifySignature(raw,'invalid',secret));
 const payment=crypto.createHmac('sha256',secret).update('pay_123|sub_123').digest('hex');assert.ok(verifySignature('pay_123|sub_123',payment,secret));assert.ok(!verifySignature('sub_123|pay_123',payment,secret));
});
test('lifecycle ordering, activation, failure, cancellation and renewal retain plan rules',()=>{
 const now=new Date(),old=new Date(now-1000),entity={plan_id:'plan_starter',current_end:Math.floor(Date.now()/1000)+86400};
 const active=stateUpdate({status:'CREATED'},entity,'ACTIVE',now,configured);assert.equal(active.planKey,'starter');assert.equal(active.status,'ACTIVE');
 assert.equal(stateUpdate({...active,lastWebhookAt:now},entity,'AUTHENTICATED',old,configured),null);
 assert.equal(stateUpdate({...active,lastWebhookAt:now},entity,'AUTHENTICATED',now,configured),null);
 assert.equal(stateUpdate({status:'CANCELLED'},entity,'ACTIVE',now,configured),null);
 assert.equal(stateUpdate({status:'ACTIVE'},entity,statuses['subscription.pending'],now,configured).status,'PENDING');
 assert.equal(stateUpdate({status:'HALTED'},entity,statuses['subscription.charged'],now,configured).status,'ACTIVE');
 assert.throws(()=>stateUpdate({status:'CREATED'},{plan_id:'unknown'},'ACTIVE',now,configured),/mapping/);
});
test('duplicate webhook event is acknowledged without repeated update',async()=>{
 const key='event_fixture',secret='fixture-secret',raw=Buffer.from(JSON.stringify({event:'subscription.activated',created_at:Math.floor(Date.now()/1000),payload:{subscription:{entity:{id:'sub_fixture'}}}}));let updates=0;
 const billing=createBilling({env:n=>n==='RAZORPAY_WEBHOOK_SECRET'?secret:'',plans:configured,prisma:{$transaction:async()=>{throw Object.assign(Error(),{code:'P2002'});},webhookEvent:{findUnique:async()=>({eventKey:key})},subscription:{update:async()=>updates++}}});let result;
 await billing.webhook({body:raw,get:name=>name==='x-razorpay-signature'?crypto.createHmac('sha256',secret).update(raw).digest('hex'):key},{json:value=>{result=value;}},e=>{throw e;});assert.equal(result.duplicate,true);assert.equal(updates,0);
});
test('plan provisioning reuses verified existing plans without POST',async()=>{
 const {ensurePlans}=require('../scripts/create-razorpay-plans');let posts=0;
 const result=await ensurePlans(async(path,method)=>{if(method==='POST')posts++;return {items:[{id:'existing',period:'monthly',interval:1,item:{currency:'INR',amount:49900,name:'ProfileHR Starter'}}]};},{free:plans.free,starter:{...plans.starter,razorpayPlanId:null}},true);assert.equal(result.starter,'existing');assert.equal(posts,0);
});
