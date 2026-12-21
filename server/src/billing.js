const crypto=require('node:crypto');
const {httpError}=require('./report-store');
const statuses={ 'subscription.authenticated':'AUTHENTICATED','subscription.activated':'ACTIVE','subscription.charged':'ACTIVE','subscription.pending':'PENDING','subscription.halted':'HALTED','subscription.cancelled':'CANCELLED','subscription.paused':'PAUSED','subscription.resumed':'ACTIVE','subscription.completed':'COMPLETED','subscription.expired':'EXPIRED' };
function verifySignature(message,signature,secret) {
  if(!secret || typeof signature!=='string' || !/^[a-f0-9]{64}$/i.test(signature))return false;
  const expected=crypto.createHmac('sha256',secret).update(message).digest();return crypto.timingSafeEqual(Buffer.from(signature,'hex'),expected);
}
function stateUpdate(existing,entity,status,time,plans) {
  if(existing.lastWebhookAt && time<existing.lastWebhookAt)return null;
  if(['CANCELLED','COMPLETED','EXPIRED'].includes(existing.status)&&!['CANCELLED','COMPLETED','EXPIRED'].includes(status))return null;
  if(existing.lastWebhookAt?.getTime()===time.getTime() && status==='AUTHENTICATED' && existing.status!=='CREATED')return null;
  const plan=Object.values(plans).find(p=>p.razorpayPlanId && p.razorpayPlanId===entity.plan_id);
  if(status==='ACTIVE'&&!plan)throw httpError(503,'Provider plan mapping requires configuration.');
  return {status,lastWebhookAt:time,currentStart:entity.current_start ? new Date(entity.current_start*1000):null,currentEnd:entity.current_end ? new Date(entity.current_end*1000):null,cancelAtCycleEnd:Boolean(entity.cancel_at_cycle_end),...(plan ? {planKey:plan.key,pendingPlanKey:existing.pendingPlanKey===plan.key ? null:existing.pendingPlanKey}: {})};
}
function createBilling({prisma,env,plans,fetchImpl=fetch}) {
  const latest=(tx,organizationId)=>tx.subscription.findFirst({where:{organizationId},orderBy:{createdAt:'desc'}});
  async function provider(path,method='GET',body) {
    if(!env('RAZORPAY_KEY_ID')||!env('RAZORPAY_KEY_SECRET'))throw httpError(503,'Razorpay credentials are not configured.');
    let response;
    try { response=await fetchImpl(`https://api.razorpay.com/v1${path}`,{method,headers:{Authorization:`Basic ${Buffer.from(`${env('RAZORPAY_KEY_ID')}:${env('RAZORPAY_KEY_SECRET')}`).toString('base64')}`,'Content-Type':'application/json'},body:body ? JSON.stringify(body):undefined,signal:AbortSignal.timeout(15000)}); }
    catch { throw httpError(502,'Razorpay request could not be confirmed. Reconcile subscription status before retrying.'); }
    const data=await response.json();if(!response.ok)throw httpError(502,'Razorpay rejected this operation. Check the subscription payment method/status in Razorpay; no local entitlement was changed.');return data;
  }
  async function lock(tx,organizationId) { await tx.$queryRaw`SELECT "id" FROM "Organization" WHERE "id" = ${organizationId} FOR UPDATE`; }
  async function payment(tx,sub,p) {
    if(!p?.id || !Number.isSafeInteger(p.amount) || p.amount<0 || !['authorized','captured','failed','refunded'].includes(p.status))return;
    const existing=await tx.paymentRecord.findUnique({where:{providerId:p.id}});
    if(existing && (existing.organizationId!==sub.organizationId || existing.subscriptionId!==sub.razorpaySubscriptionId))throw httpError(409,'Payment association mismatch.');
    if(existing && ['captured','refunded'].includes(existing.status) && ['authorized','failed'].includes(p.status))return;
    const data={organizationId:sub.organizationId,providerId:p.id,subscriptionId:sub.razorpaySubscriptionId,amountPaise:p.amount,currency:p.currency,status:p.status};
    await tx.paymentRecord.upsert({where:{providerId:p.id},create:data,update:{status:p.status,amountPaise:p.amount}});
  }
  async function webhook(req,res,next) {
    try {
      if(!env('RAZORPAY_WEBHOOK_SECRET'))throw httpError(503,'Webhook is not configured.');
      if(!Buffer.isBuffer(req.body)||!verifySignature(req.body,req.get('x-razorpay-signature'),env('RAZORPAY_WEBHOOK_SECRET')))throw httpError(400,'Invalid webhook signature.');
      let data;try{data=JSON.parse(req.body.toString('utf8'));}catch{throw httpError(400,'Invalid webhook JSON.');}
      const type=data.event,status=statuses[type],entity=data.payload?.subscription?.entity;
      const eventKey=(req.get('x-razorpay-event-id')||crypto.createHash('sha256').update(req.body).digest('hex')).slice(0,200);
      const time=new Date(data.created_at*1000);if(!Number.isFinite(time.getTime()) || time>new Date(Date.now()+300000))throw httpError(400,'Invalid event timestamp.');
      try {await prisma.$transaction(async tx=>{
        await tx.webhookEvent.create({data:{eventKey,eventType:String(type).slice(0,100)}});
        if(!entity?.id || !status)return;
        const existing=await tx.subscription.findUnique({where:{razorpaySubscriptionId:entity.id}});
        if(!existing)throw httpError(503,'Subscription registration is not available yet; retry delivery.');
        await lock(tx,existing.organizationId);
        const current=await tx.subscription.findUnique({where:{id:existing.id}});
        const update=stateUpdate(current,entity,status,time,plans);
        if(update)await tx.subscription.update({where:{id:current.id},data:update});
        await payment(tx,current,data.payload?.payment?.entity);
      },{timeout:20000});}catch(error){if(error.code==='P2002' && await prisma.webhookEvent.findUnique({where:{eventKey}}))return res.json({received:true,duplicate:true});throw error;}
      res.json({received:true});
    }catch(error){next(error);}
  }
  async function reconcile(organizationId) {
    return prisma.$transaction(async tx=>{
      await lock(tx,organizationId);const sub=await latest(tx,organizationId);if(!sub)throw httpError(404,'No subscription to synchronize.');
      const entity=await provider(`/subscriptions/${encodeURIComponent(sub.razorpaySubscriptionId)}`);
      const status=String(entity.status).toUpperCase();if(!Object.values(statuses).includes(status))throw httpError(502,'Unrecognized provider status.');
      const update=stateUpdate(sub,entity,status,new Date(),plans);return update ? tx.subscription.update({where:{id:sub.id},data:update}):sub;
    },{timeout:25000});
  }
  function mount(app,authenticate,requireOwner) {
    const session=(req,res,next)=>req.authType==='api_key'?res.status(403).json({error:'Use your signed-in web account for billing.'}):next();
    const route=(path,handler)=>app.post(path,authenticate,session,requireOwner,async(req,res,next)=>{try{res.json(await handler(req));}catch(e){next(e);}});
    route('/api/billing/checkout',async req=>{
      const plan=plans[req.body.planKey];if(!plan || plan.key==='free')throw httpError(400,'Choose a paid plan.');if(!plan.razorpayPlanId)throw httpError(503,'Configure the matching Razorpay plan ID first.');
      const sub=await prisma.$transaction(async tx=>{
        const org=req.user.organizationId;await lock(tx,org);const prior=await latest(tx,org);
        if(prior && prior.status==='CREATED') {if(prior.planKey!==plan.key)throw httpError(409,'Resolve or cancel the pending subscription before choosing another plan.');return prior;}
        if(prior && !['CANCELLED','COMPLETED','EXPIRED'].includes(prior.status))throw httpError(409,'Use Change plan for your existing subscription.');
        const entity=await provider('/subscriptions','POST',{plan_id:plan.razorpayPlanId,total_count:120,quantity:1,customer_notify:1,notes:{organization_id:org,plan_key:plan.key}});
        return tx.subscription.create({data:{organizationId:org,razorpaySubscriptionId:entity.id,planKey:plan.key,status:'CREATED',checkoutUrl:entity.short_url || null}});
      },{timeout:25000});
      return {subscriptionId:sub.razorpaySubscriptionId,keyId:env('RAZORPAY_KEY_ID'),checkoutUrl:sub.checkoutUrl};
    });
    route('/api/billing/verify',async req=>{
      const sub=await latest(prisma,req.user.organizationId);if(!sub || req.body.razorpay_subscription_id!==sub.razorpaySubscriptionId)throw httpError(400,'Subscription does not match this workspace.');
      const id=req.body.razorpay_payment_id;if(typeof id!=='string'||!/^pay_[A-Za-z0-9]+$/.test(id)||!verifySignature(`${id}|${sub.razorpaySubscriptionId}`,req.body.razorpay_signature,env('RAZORPAY_KEY_SECRET')))throw httpError(400,'Payment verification failed.');
      const p=await provider(`/payments/${encodeURIComponent(id)}`);await prisma.$transaction(tx=>payment(tx,sub,p));
      await reconcile(req.user.organizationId);return {verified:true,message:'Payment response verified. Entitlements follow the confirmed provider subscription state.'};
    });
    route('/api/billing/sync',async req=>{const sub=await reconcile(req.user.organizationId);return {status:sub.status,planKey:sub.planKey,pendingPlanKey:sub.pendingPlanKey};});
    route('/api/billing/cancel',async req=>prisma.$transaction(async tx=>{
      await lock(tx,req.user.organizationId);const sub=await latest(tx,req.user.organizationId);if(!sub || ['CANCELLED','COMPLETED','EXPIRED'].includes(sub.status))throw httpError(400,'No cancellable subscription.');
      const atEnd=sub.status==='ACTIVE';await provider(`/subscriptions/${encodeURIComponent(sub.razorpaySubscriptionId)}/cancel`,'POST',{cancel_at_cycle_end:atEnd});
      await tx.subscription.update({where:{id:sub.id},data:{cancelAtCycleEnd:atEnd}});return {message:atEnd?'Cancellation scheduled at cycle end; provider confirmation determines final status.':'Cancellation requested; synchronize to confirm.'};
    },{timeout:25000}));
    route('/api/billing/change-plan',async req=>prisma.$transaction(async tx=>{
      const plan=plans[req.body.planKey];if(!plan||plan.key==='free'||!plan.razorpayPlanId)throw httpError(400,'Choose a configured paid plan. To return to Free, cancel at cycle end.');
      await lock(tx,req.user.organizationId);const sub=await latest(tx,req.user.organizationId);if(!sub||sub.status!=='ACTIVE'||sub.cancelAtCycleEnd)throw httpError(409,'An active subscription without pending cancellation is required.');
      if(sub.pendingPlanKey)throw httpError(409,'A plan change is already pending. Synchronize before requesting another.');
      const members=await tx.user.count({where:{organizationId:req.user.organizationId}});const invites=await tx.teamInvite.count({where:{organizationId:req.user.organizationId,acceptedAt:null,expiresAt:{gt:new Date()}}});if(members+invites>plan.seats)throw httpError(409,'Resolve team members and open invitations before reducing seat capacity.');
      await provider(`/subscriptions/${encodeURIComponent(sub.razorpaySubscriptionId)}`,'PATCH',{plan_id:plan.razorpayPlanId,schedule_change_at:'cycle_end',customer_notify:true});
      await tx.subscription.update({where:{id:sub.id},data:{pendingPlanKey:plan.key}});return {message:'Plan change requested for the next billing cycle. Current quotas remain until provider confirmation.'};
    },{timeout:25000}));
    app.get('/api/billing/history',authenticate,session,requireOwner,async(req,res,next)=>{try{res.json({subscriptions:await prisma.subscription.findMany({where:{organizationId:req.user.organizationId},orderBy:{createdAt:'desc'},take:50,select:{id:true,planKey:true,status:true,currentStart:true,currentEnd:true,pendingPlanKey:true,cancelAtCycleEnd:true,createdAt:true}}),payments:await prisma.paymentRecord.findMany({where:{organizationId:req.user.organizationId},orderBy:{recordedAt:'desc'},take:100,select:{providerId:true,amountPaise:true,currency:true,status:true,recordedAt:true}})});}catch(e){next(e);}});
  }
  return {webhook,mount,reconcile,provider};
}
module.exports={createBilling,verifySignature,stateUpdate,statuses};
