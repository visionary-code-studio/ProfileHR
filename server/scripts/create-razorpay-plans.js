require('dotenv').config();
const {createBilling}=require('../src/billing');
const {plans,env}=require('../src/config');
const billing=createBilling({prisma:null,plans,env});
function matches(plan,expected){return plan.period==='monthly' && plan.interval===1 && plan.item?.currency==='INR' && plan.item?.amount===expected.pricePaise;}
async function ensurePlans(provider,configuration,allowCreate=false){
 const available=[];
 for(let skip=0;;skip+=100){if(skip>=10000)throw Error('Plan inventory limit reached; inspect plans manually before creating more.');const page=await provider(`/plans?count=100&skip=${skip}`);available.push(...page.items);if(page.items.length<100)break;}
 const result={};
 for(const plan of Object.values(configuration).filter(p=>p.key!=='free')){
   let existing=plan.razorpayPlanId ? await provider(`/plans/${encodeURIComponent(plan.razorpayPlanId)}`) : available.find(p=>matches(p,plan) && p.item?.name===`ProfileHR ${plan.name}`);
   if(existing && !matches(existing,plan))throw Error(`Configured ${plan.key} plan has a different amount/currency/interval.`);
   if(!existing){if(!allowCreate){result[plan.key]='MISSING (run with --create after review)';continue;}existing=await provider('/plans','POST',{period:'monthly',interval:1,item:{name:`ProfileHR ${plan.name}`,amount:plan.pricePaise,currency:'INR',description:`ProfileHR ${plan.name} monthly subscription`}});}
   result[plan.key]=existing.id;
 }
 return result;
}
if(require.main===module){
 const create=process.argv.includes('--create');
 if(create && !env('RAZORPAY_KEY_ID').startsWith('rzp_test_') && env('ALLOW_LIVE_PLAN_CREATION')!=='true')throw Error('Live plan creation requires explicit ALLOW_LIVE_PLAN_CREATION=true. Start in Test Mode.');
 ensurePlans(billing.provider,plans,create).then(result=>{for(const [key,id] of Object.entries(result))console.log(`RAZORPAY_PLAN_${key.toUpperCase()}_ID=${id}`);}).catch(()=>{console.error('Plan inspection/creation failed. Check server credentials and provider configuration; no credentials are logged.');process.exitCode=1;});
}
module.exports={ensurePlans,matches};
