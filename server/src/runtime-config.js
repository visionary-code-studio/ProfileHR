function validateRuntime(env) {
  if(!env('DATABASE_URL') || env('JWT_SECRET').length<32)throw Error('Database and session secret configuration are required.');
  if(env('NODE_ENV')!=='production')return;
  const origin=new URL(env('WEB_ORIGIN'));
  if(origin.protocol!=='https:' || origin.username || origin.password || origin.pathname!=='/' || origin.search || origin.hash)throw Error('Production WEB_ORIGIN must be an HTTPS origin.');
  if(env('PASSWORD_RESET_LOCAL_LINK')==='true')throw Error('Local password reset links are disabled in production.');
  if(/local-development|change.this|replace.this/i.test(env('JWT_SECRET')))throw Error('Replace the example session secret before production.');
}
module.exports={validateRuntime};
