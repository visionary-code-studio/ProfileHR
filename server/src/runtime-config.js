function validateRuntime(env) {
  if(!env('DATABASE_URL') || env('JWT_SECRET').length<32)throw Error('Database and session secret configuration are required.');
  if(env('NODE_ENV')!=='production')return;
  let origin;
  try { origin = new URL(env('WEB_ORIGIN')); }
  catch { throw Error('Production WEB_ORIGIN must be set to the service HTTPS origin from Render (for example, https://profilehr-demo.onrender.com).'); }
  if(origin.protocol!=='https:' || origin.username || origin.password || origin.pathname!=='/' || origin.search || origin.hash)throw Error('Production WEB_ORIGIN must be an HTTPS origin.');
  if(env('PASSWORD_RESET_LOCAL_LINK')==='true')throw Error('Local password reset links are disabled in production.');
  if(/local-development|change.this|replace.this/i.test(env('JWT_SECRET')))throw Error('Replace the example session secret before production.');
}
module.exports={validateRuntime};
