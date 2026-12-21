// Local visual QA only. No database, credentials, external requests or real people.
const express=require('express'),fs=require('node:fs'),path=require('node:path');
const {buildIntelligence}=require('../src/intelligence');
const app=express(),publicDir=path.join(__dirname,'../public');
const target={platform:'github',kind:'repository',url:'https://github.com/example/demo-workspace',username:'example'};
const report=buildIntelligence({target,github:{name:'Demo repository — fictional QA fixture',profileType:'User',repositorySampleSize:1,nonForkRepoCount:1,languages:['TypeScript'],repositories:[{name:'demo-workspace',fullName:'example/demo-workspace',url:target.url,description:'A fictional project management application for visual testing.',language:'TypeScript',readmeStatus:'available',readme:'# Demo project\n## Setup\nInstall dependencies.\n## Usage\nExample workflow.\n## Architecture\nReact interface and Express API.\n## Tests\nRun tests.',files:[{name:'package.json',text:'{"dependencies":{"react":"1","express":"1","pg":"1"}}'}]}]},job:{title:'Full-Stack Developer',description:'Build accessible web interfaces and backend APIs.',requiredSkills:['React','Express','PostgreSQL'],preferredSkills:['Docker']}});
report.summary='DEMO DATA — NOT A REAL CANDIDATE\n\n'+report.summary;
app.get('/preview-bootstrap.js',(_req,res)=>res.type('js').send("localStorage.setItem('profilehr.session.v1','cookie-session');"));
app.get('/api/me',(_req,res)=>res.json({user:{name:'Demo Recruiter',role:'OWNER'},organization:{name:'Demo workspace · fictional data'},plan:{name:'Free',key:'free',quota:10,seats:1},usage:{used:1,quota:10,remaining:9},memberCount:1,subscription:null}));
app.get('/api/candidates',(_req,res)=>res.json({candidates:[]}));app.get('/api/candidate-requests',(_req,res)=>res.json({requests:[]}));app.get('/api/extension-keys',(_req,res)=>res.json({keys:[]}));
app.get('/api/reports',(_req,res)=>res.json({reports:[{id:'demo',source:'github-repository · DEMO',sourceUrl:target.url,createdAt:report.generatedAt}],hasMore:false}));
app.get('/api/reports/demo',(_req,res)=>res.json({report}));app.get('/api/billing/history',(_req,res)=>res.json({subscriptions:[],payments:[]}));
app.use('/api',(_req,res)=>res.status(403).json({error:'Read-only visual demo. No writes, provider calls or real accounts are available.'}));
app.get('/',(_req,res)=>res.type('html').send(fs.readFileSync(path.join(publicDir,'index.html'),'utf8').replace('<script src="/app.js"','<script src="/preview-bootstrap.js"></script><script src="/app.js"')));
app.use(express.static(publicDir));
app.listen(4174,'127.0.0.1',()=>console.log('Read-only fictional UI fixture at http://127.0.0.1:4174'));
