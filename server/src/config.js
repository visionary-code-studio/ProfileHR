const env = (key, fallback = '') => process.env[key] || fallback;

const plans = {
  free: { key: 'free', name: 'Free', pricePaise: 0, quota: 10, seats: 1, razorpayPlanId: null },
  starter: { key: 'starter', name: 'Starter', pricePaise: 49900, quota: 100, seats: 1, razorpayPlanId: env('RAZORPAY_PLAN_STARTER_ID') },
  pro: { key: 'pro', name: 'Recruiter Pro', pricePaise: 149900, quota: 500, seats: 1, razorpayPlanId: env('RAZORPAY_PLAN_PRO_ID') },
  agency: { key: 'agency', name: 'Agency', pricePaise: 499900, quota: 2000, seats: 5, razorpayPlanId: env('RAZORPAY_PLAN_AGENCY_ID') }
};

module.exports = { env, plans };
