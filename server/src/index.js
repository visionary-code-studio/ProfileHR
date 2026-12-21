require('dotenv').config();
const path = require('node:path');
const crypto = require('node:crypto');
const express = require('express');
const cors = require('cors');
const helmet = require('helmet');
const rateLimit = require('express-rate-limit');
const nodemailer = require('nodemailer');
const { prisma } = require('./store');
const { env, plans } = require('./config');
const { sha256, randomToken, constantTimeEqual, issueSession, authenticate, requireOwner, bcrypt } = require('./security');
const { mountIndependent } = require('./independent');
const { createGithubClient } = require('./github');
const { saveReport, fingerprint } = require('./report-store');
const githubClient = createGithubClient();
const { buildIntelligence } = require('./intelligence');
const { enrichWithGemini } = require('./gemini');
const billing = require('./billing').createBilling({ prisma, env, plans });

const app = express();
require('./runtime-config').validateRuntime(env);
const PORT = Number(env('PORT', '4000'));
const CONSENT_VERSION = '2026-11-v1';
const RETENTION_DAYS = Math.max(30, Math.min(365, Number(env('CANDIDATE_RETENTION_DAYS', '180'))));
const WEB_ORIGIN = env('WEB_ORIGIN', 'http://localhost:4000').replace(/\/$/, '');
const extensionOrigins = env('CHROME_EXTENSION_ID') ? [`chrome-extension://${env('CHROME_EXTENSION_ID')}`] : [];
const allowedOrigins = [WEB_ORIGIN, ...(env('NODE_ENV') === 'production' ? [] : ['http://localhost:4000', 'http://127.0.0.1:4000']), ...extensionOrigins];

app.disable('x-powered-by');
app.set('trust proxy', Number(env('TRUST_PROXY_HOPS', '0')));
app.use((req,res,next) => { const requestId=crypto.randomUUID(),started=Date.now();res.setHeader('X-Request-Id',requestId);res.on('finish',()=>console.log(JSON.stringify({requestId,method:req.method,route:req.route?.path || 'unmatched',status:res.statusCode,durationMs:Date.now()-started})));next(); });
app.use(helmet({
  contentSecurityPolicy: {
    directives: {
      defaultSrc: ["'self'"], baseUri: ["'self'"], objectSrc: ["'none'"],
      scriptSrc: ["'self'", 'https://checkout.razorpay.com'], styleSrc: ["'self'", "'unsafe-inline'"], imgSrc: ["'self'", 'data:'],
      connectSrc: ["'self'", 'https://api.razorpay.com', 'https://checkout.razorpay.com'], frameSrc: ['https://api.razorpay.com', 'https://checkout.razorpay.com'], frameAncestors: ["'none'"]
    }
  }, crossOriginEmbedderPolicy: false
}));
app.use(cors({ origin(origin, callback) {
  if (!origin || allowedOrigins.includes(origin)) return callback(null, true);
  return callback(new Error('Origin not allowed by ProfileHR CORS policy.'));
}, methods: ['GET', 'POST', 'DELETE', 'OPTIONS'], allowedHeaders: ['Content-Type', 'Authorization', 'X-Razorpay-Signature'] }));

const authLimiter = rateLimit({ windowMs: 15 * 60 * 1000, limit: 15, standardHeaders: 'draft-7', legacyHeaders: false });
const passwordResetLimiter = rateLimit({ windowMs: 15 * 60 * 1000, limit: 5, standardHeaders: 'draft-7', legacyHeaders: false });
const intakeLimiter = rateLimit({ windowMs: 60 * 60 * 1000, limit: 20, standardHeaders: 'draft-7', legacyHeaders: false });
const apiLimiter = rateLimit({ windowMs: 60 * 1000, limit: 120, standardHeaders: 'draft-7', legacyHeaders: false });

// Razorpay requires the exact raw request bytes for webhook signature verification.
app.post('/api/webhooks/razorpay', express.raw({ type: 'application/json', limit: '1mb' }), billing.webhook);

app.use(express.json({ limit: '1mb' }));
app.use('/api', apiLimiter);
app.use('/api', (req,res,next) => {res.setHeader('Cache-Control','no-store');if(['POST','PATCH','PUT'].includes(req.method) && (!req.body || typeof req.body!=='object' || Array.isArray(req.body)))return res.status(400).json({error:'A JSON object is required.'});next();});

function webSession(res,user) { const token=issueSession(user);res.cookie('profilehr_session',token,{httpOnly:true,secure:env('NODE_ENV')==='production',sameSite:'strict',path:'/',maxAge:12*60*60*1000});return token; }
app.post('/api/auth/logout', (req,res) => {res.clearCookie('profilehr_session',{httpOnly:true,secure:env('NODE_ENV')==='production',sameSite:'strict',path:'/'});res.json({ok:true});});
const safeUser = (user) => ({ id: user.id, name: user.name, email: user.email, role: user.role, organizationId: user.organizationId });
const orgId = (req) => req.user.organizationId;
const text = (value, max = 4000) => typeof value === 'string' ? value.trim().slice(0, max) : '';
const parseOptionalCount = (value) => {
  if (value === '' || value === null || value === undefined) return null;
  const n = Number(value);
  return Number.isInteger(n) && n >= 0 && n <= 100000000 ? n : null;
};
const validLinkedInUrl = (value) => !value || /^https:\/\/(www\.)?linkedin\.com\/(in|pub)\/[a-zA-Z0-9_%.-]+\/?$/i.test(value);
const validGithub = (value) => !value || /^[a-zA-Z0-9](?:[a-zA-Z0-9-]{0,37}[a-zA-Z0-9])?$/.test(value);
const startOfMonth = () => { const d = new Date(); return { year: d.getUTCFullYear(), month: d.getUTCMonth() + 1 }; };

async function currentPlan(organizationId) {
  const subscription = await prisma.subscription.findFirst({ where: { organizationId }, orderBy: { createdAt: 'desc' } });
  const isActive = subscription?.status === 'ACTIVE' && (!subscription.currentEnd || subscription.currentEnd > new Date());
  return { plan: isActive ? plans[subscription.planKey] || plans.free : plans.free, subscription: subscription || null, isActive };
}
async function currentUsage(organizationId) {
  const { year, month } = startOfMonth();
  const usage = await prisma.usageCounter.findUnique({ where: { organizationId_year_month: { organizationId, year, month } } });
  return usage?.reportsUsed || 0;
}
const fetchGithub = githubClient.profile;

app.get('/api/healthz', (_req, res) => res.json({ ok: true, service: 'profilehr-business', version: '2.2.0' }));
app.get('/api/plans', (_req, res) => res.json({ plans: Object.values(plans).map(({ razorpayPlanId, ...p }) => p), currency: 'INR', billing: 'monthly' }));

app.post('/api/auth/register', authLimiter, async (req, res, next) => {
  try {
    const name = text(req.body.name, 80);
    const email = text(req.body.email, 180).toLowerCase();
    const password = typeof req.body.password === 'string' ? req.body.password : '';
    const organizationName = text(req.body.organizationName, 120) || `${name}'s workspace`;
    if (name.length < 2 || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email) || password.length < 10 || Buffer.byteLength(password, 'utf8') > 72) {
      return res.status(400).json({ error: 'Enter your name, a valid email, and a password of 10–72 UTF-8 bytes.' });
    }
    const existing = await prisma.user.findUnique({ where: { email } });
    if (existing) return res.status(409).json({ error: 'An account with this email already exists.' });
    const passwordHash = await bcrypt.hash(password, 12);
    const result = await prisma.$transaction(async (tx) => {
      const user = await tx.user.create({ data: { name, email, passwordHash, role: 'OWNER' } });
      const organization = await tx.organization.create({ data: { name: organizationName, ownerId: user.id } });
      const updatedUser = await tx.user.update({ where: { id: user.id }, data: { organizationId: organization.id } });
      return { user: updatedUser, organization };
    });
    return res.status(201).json({ token: webSession(res,result.user), user: safeUser(result.user), organization: { id: result.organization.id, name: result.organization.name } });
  } catch (error) { return next(error); }
});

app.post('/api/auth/login', authLimiter, async (req, res, next) => {
  try {
    const email = text(req.body.email, 180).toLowerCase();
    const password = typeof req.body.password === 'string' ? req.body.password : '';
    const user = await prisma.user.findUnique({ where: { email } });
    if (!user || !(await bcrypt.compare(password, user.passwordHash))) return res.status(401).json({ error: 'Email or password is incorrect.' });
    return res.json({ token: webSession(res,user), user: safeUser(user) });
  } catch (error) { return next(error); }
});

const passwordResetMessage = 'If an account exists for that email, password reset instructions will be sent.';
function smtpIsConfigured() {
  return Boolean(env('SMTP_HOST') && env('SMTP_USER') && env('SMTP_PASS') && env('MAIL_FROM'));
}
function createMailTransport() {
  return nodemailer.createTransport({
    host: env('SMTP_HOST'),
    port: Number(env('SMTP_PORT', '587')),
    secure: env('SMTP_SECURE') === 'true',
    auth: { user: env('SMTP_USER'), pass: env('SMTP_PASS') },
    connectionTimeout: 10000,
    greetingTimeout: 10000,
    socketTimeout: 15000
  });
}

app.post('/api/auth/forgot-password', passwordResetLimiter, async (req, res, next) => {
  try {
    const email = text(req.body.email, 180).toLowerCase();
    const validEmail = /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email);
    const localLinkMode = env('PASSWORD_RESET_LOCAL_LINK') === 'true';
    if (!smtpIsConfigured() && !localLinkMode) {
      return res.status(503).json({ error: 'Password reset email is not configured. Ask the workspace administrator to configure SMTP.' });
    }
    if (!validEmail) return res.json({ message: passwordResetMessage });

    const user = await prisma.user.findUnique({ where: { email } });
    if (!user) return res.json({ message: passwordResetMessage });

    const token = randomToken();
    const expiresAt = new Date(Date.now() + 30 * 60 * 1000);
    await prisma.$transaction(async (tx) => {
      await tx.passwordResetToken.deleteMany({ where: { userId: user.id, usedAt: null } });
      await tx.passwordResetToken.create({ data: { userId: user.id, tokenHash: sha256(token), expiresAt } });
    });

    const resetUrl = `${WEB_ORIGIN}/reset-password#${token}`;
    if (smtpIsConfigured()) {
      try {
        await createMailTransport().sendMail({
          from: env('MAIL_FROM'),
          to: user.email,
          subject: 'Reset your ProfileHR password',
          text: `A password reset was requested for your ProfileHR account. Open this one-time link within 30 minutes: ${resetUrl}\n\nIf you did not request this, you can ignore this email.`,
          html: `<div style=\"font-family:Arial,sans-serif;line-height:1.6;color:#172018\"><h2>Reset your ProfileHR password</h2><p>A password reset was requested for your ProfileHR account.</p><p><a href=\"${resetUrl}\" style=\"display:inline-block;padding:12px 18px;background:#c4ff57;color:#182014;text-decoration:none;border-radius:8px;font-weight:bold\">Reset password</a></p><p>This one-time link expires in 30 minutes. If you did not request this, you can ignore this email.</p></div>`
        });
      } catch (mailError) {
        await prisma.passwordResetToken.updateMany({ where: { userId: user.id, tokenHash: sha256(token), usedAt: null }, data: { usedAt: new Date() } });
        console.error('[ProfileHR email delivery] Password reset delivery failed.');
        return res.status(503).json({ error: 'We could not send the reset email. Check the SMTP configuration and try again.' });
      }
      return res.json({ message: passwordResetMessage });
    }

    // Local-only convenience: Docker Compose binds the web service to 127.0.0.1.
    // Never enable this on an internet-accessible production deployment.
    return res.json({ message: 'Local development mode: use the one-time link below. It expires in 30 minutes.', developmentResetUrl: resetUrl });
  } catch (error) { return next(error); }
});

app.post('/api/auth/reset-password', passwordResetLimiter, async (req, res, next) => {
  try {
    const token = text(req.body.token, 256);
    const password = typeof req.body.password === 'string' ? req.body.password : '';
    if (!token || password.length < 10 || Buffer.byteLength(password, 'utf8') > 72) {
      return res.status(400).json({ error: 'Use a valid reset link and a password of 10–72 UTF-8 bytes.' });
    }
    const resetRecord = await prisma.passwordResetToken.findUnique({ where: { tokenHash: sha256(token) } });
    const now = new Date();
    if (!resetRecord || resetRecord.usedAt || resetRecord.expiresAt <= now) {
      return res.status(400).json({ error: 'This password reset link is invalid, expired, or already used. Request a new link.' });
    }

    const passwordHash = await bcrypt.hash(password, 12);
    const updated = await prisma.$transaction(async (tx) => {
      const claimed = await tx.passwordResetToken.updateMany({
        where: { id: resetRecord.id, usedAt: null, expiresAt: { gt: now } },
        data: { usedAt: now }
      });
      if (claimed.count !== 1) return false;
      await tx.user.update({ where: { id: resetRecord.userId }, data: { passwordHash, sessionVersion: { increment: 1 } } });
      await tx.passwordResetToken.updateMany({ where: { userId: resetRecord.userId, usedAt: null }, data: { usedAt: now } });
      return true;
    });
    if (!updated) return res.status(400).json({ error: 'This password reset link is invalid, expired, or already used. Request a new link.' });
    return res.json({ message: 'Your password has been reset. Sign in with your new password.' });
  } catch (error) { return next(error); }
});

app.get('/api/me', authenticate, async (req, res, next) => {
  try {
    const [organization, { plan, subscription }, used, memberCount] = await Promise.all([
      prisma.organization.findUnique({ where: { id: orgId(req) }, select: { id: true, name: true, createdAt: true } }),
      currentPlan(orgId(req)), currentUsage(orgId(req)),
      prisma.user.count({ where: { organizationId: orgId(req) } })
    ]);
    const quota = plan.quota;
    res.json({ user: safeUser(req.user), organization, plan, subscription: subscription ? { status: subscription.status, planKey: subscription.planKey, currentEnd: subscription.currentEnd } : null, usage: { used, quota, remaining: Math.max(0, quota - used) }, memberCount });
  } catch (error) { next(error); }
});

app.post('/api/extension-keys', authenticate, requireOwner, async (req, res, next) => {
  try {
    const raw = randomToken('ph_live_');
    const key = await prisma.apiKey.create({ data: { organizationId: orgId(req), userId: req.user.id, keyHash: sha256(raw), label: text(req.body.label, 80) || 'Chrome extension' } });
    res.status(201).json({ id: key.id, key: raw, warning: 'Copy this key now. It is shown only once.' });
  } catch (error) { next(error); }
});
app.get('/api/extension-keys', authenticate, async (req, res, next) => {
  try {
    const keys = await prisma.apiKey.findMany({ where: { organizationId: orgId(req) }, select: { id: true, label: true, lastUsedAt: true, revokedAt: true, createdAt: true }, orderBy: { createdAt: 'desc' } });
    res.json({ keys });
  } catch (error) { next(error); }
});
app.delete('/api/extension-keys/:id', authenticate, requireOwner, async (req, res, next) => {
  try {
    await prisma.apiKey.updateMany({ where: { id: req.params.id, organizationId: orgId(req), revokedAt: null }, data: { revokedAt: new Date() } });
    res.json({ ok: true });
  } catch (error) { next(error); }
});

app.post('/api/candidate-requests', authenticate, async (req, res, next) => {
  try {
    const candidateName = text(req.body.candidateName, 100) || null;
    const candidateEmail = text(req.body.candidateEmail, 180).toLowerCase() || null;
    if (candidateEmail && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(candidateEmail)) return res.status(400).json({ error: 'Candidate email is not valid.' });
    const token = randomToken();
    const expiresAt = new Date(Date.now() + 14 * 86400000);
    const invite = await prisma.consentRequest.create({ data: { organizationId: orgId(req), createdByUserId: req.user.id, tokenHash: sha256(token), candidateName, candidateEmail, expiresAt } });
    res.status(201).json({ id: invite.id, link: `${WEB_ORIGIN}/c/${token}`, expiresAt, instructions: 'Send this link to the candidate. They submit their own profile information and consent directly to ProfileHR.' });
  } catch (error) { next(error); }
});

app.post('/api/candidate-requests/:id/renew', authenticate, async (req, res, next) => {
  try {
    const invite = await prisma.consentRequest.findFirst({ where: { id: req.params.id, organizationId: orgId(req), status: 'OPEN' } });
    if (!invite) return res.status(404).json({ error: 'Only an open consent request can be renewed.' });
    const token = randomToken();
    const expiresAt = new Date(Date.now() + 14 * 86400000);
    await prisma.consentRequest.update({ where: { id: invite.id }, data: { tokenHash: sha256(token), expiresAt } });
    res.json({ link: `${WEB_ORIGIN}/c/${token}`, expiresAt, message: 'A fresh consent link was created. The previous link is now invalid.' });
  } catch (error) { next(error); }
});

app.get('/api/candidate-requests', authenticate, async (req, res, next) => {
  try {
    const requests = await prisma.consentRequest.findMany({ where: { organizationId: orgId(req) }, include: { candidate: { select: { id: true, name: true } } }, orderBy: { createdAt: 'desc' }, take: 50 });
    res.json({ requests: requests.map((r) => ({ id: r.id, candidateName: r.candidateName, candidateEmail: r.candidateEmail, status: r.status, expiresAt: r.expiresAt, createdAt: r.createdAt, candidate: r.candidate })) });
  } catch (error) { next(error); }
});

app.get('/api/intake/:token', intakeLimiter, async (req, res, next) => {
  try {
    const invite = await prisma.consentRequest.findUnique({ where: { tokenHash: sha256(req.params.token) }, include: { organization: { select: { name: true } } } });
    if (!invite || invite.status !== 'OPEN' || invite.expiresAt < new Date()) return res.status(404).json({ error: 'This candidate request is unavailable or has expired.' });
    res.json({ organizationName: invite.organization.name, candidateName: invite.candidateName, candidateEmail: invite.candidateEmail, consentVersion: CONSENT_VERSION, retentionDays: RETENTION_DAYS, expiresAt: invite.expiresAt });
  } catch (error) { next(error); }
});

app.post('/api/intake/:token', intakeLimiter, async (req, res, next) => {
  try {
    const invite = await prisma.consentRequest.findUnique({ where: { tokenHash: sha256(req.params.token) }, include: { organization: { select: { name: true } } } });
    if (!invite || invite.status !== 'OPEN' || invite.expiresAt < new Date()) return res.status(404).json({ error: 'This candidate request is unavailable or has expired.' });
    if (req.body.consent !== true) return res.status(400).json({ error: 'Consent is required to submit profile information.' });
    const name = text(req.body.name, 100) || invite.candidateName;
    const email = (text(req.body.email, 180) || invite.candidateEmail || '').toLowerCase() || null;
    if (email && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) return res.status(400).json({ error: 'Enter a valid email address.' });
    const linkedinUrl = text(req.body.linkedinUrl, 300);
    const githubUsername = text(req.body.githubUsername, 40);
    const postRecency = ['WITHIN_30_DAYS', 'WITHIN_90_DAYS', 'OLDER_THAN_90_DAYS', 'NONE', 'NOT_SHARED'].includes(req.body.linkedinPostRecency) ? req.body.linkedinPostRecency : 'NOT_SHARED';
    const rawSkills = Array.isArray(req.body.linkedinSkills) ? req.body.linkedinSkills : text(req.body.linkedinSkills, 1000).split(',');
    const linkedinSkills = [...new Set(rawSkills.map((s) => text(String(s), 50)).filter(Boolean))].slice(0, 30);
    if (!name || name.length < 2) return res.status(400).json({ error: 'Please enter your name.' });
    if (linkedinUrl && !validLinkedInUrl(linkedinUrl)) return res.status(400).json({ error: 'Enter a standard LinkedIn profile URL (linkedin.com/in/…). No LinkedIn page will be accessed by ProfileHR.' });
    if (githubUsername && !validGithub(githubUsername)) return res.status(400).json({ error: 'GitHub username format is not valid.' });
    const lastPostRaw = text(req.body.linkedinLastPostAt, 30);
    const lastPost = lastPostRaw ? new Date(lastPostRaw) : null;
    const followers = parseOptionalCount(req.body.linkedinFollowers);
    const connections = parseOptionalCount(req.body.linkedinConnections);
    const consentText = `I confirm that I am the person described and voluntarily submit the information in this form to ${invite.organization.name} for the stated recruitment review. I understand that ProfileHR will process these fields on the organisation's behalf, retrieve public GitHub profile/repository metadata only for the username I provide, show the report to that organisation, and retain the submission for up to ${RETENTION_DAYS} days unless deleted earlier. I can request correction or deletion from the organisation that invited me. LinkedIn details are self-supplied and are not fetched or verified by ProfileHR.`;
    const candidate = await prisma.$transaction(async (tx) => {
      const claimed=await tx.consentRequest.updateMany({where:{id:invite.id,status:'OPEN',tokenHash:sha256(req.params.token),expiresAt:{gt:new Date()}},data:{status:'SUBMITTED'}});
      if(claimed.count!==1)throw Object.assign(new Error('Candidate request was already used, renewed or expired.'),{status:409});
      const record = await tx.candidate.create({ data: {
        organizationId: invite.organizationId, createdByUserId: invite.createdByUserId, consentRequestId: invite.id,
        name, email, headline: text(req.body.headline, 240) || null, location: text(req.body.location, 160) || null,
        about: text(req.body.about, 4000) || null, experienceText: text(req.body.experienceText, 4000) || null,
        linkedinUrl: linkedinUrl || null, linkedinFollowers: followers, linkedinConnections: connections,
        linkedinPostRecency: postRecency, linkedinLastPostAt: lastPost && !Number.isNaN(lastPost.getTime()) ? lastPost : null,
        linkedinSkills, githubUsername: githubUsername || null,
        consentAt: new Date(), consentTextVersion: CONSENT_VERSION, retentionUntil: new Date(Date.now() + RETENTION_DAYS * 86400000)
      } });
      await tx.consentRequest.update({ where: { id: invite.id }, data: { status: 'SUBMITTED', submittedAt: new Date(), consentTextVersion: CONSENT_VERSION, consentStatement: consentText } });
      return record;
    });
    res.status(201).json({ ok: true, candidateId: candidate.id, message: 'Your information and consent have been recorded. The recruiting organisation can now review your submitted profile summary.' });
  } catch (error) { next(error); }
});

app.get('/api/candidates', authenticate, async (req, res, next) => {
  try {
    const candidates = await prisma.candidate.findMany({ where: { organizationId: orgId(req) }, include: { reports: { orderBy: { createdAt: 'desc' }, take: 1, select: { id: true, createdAt: true, source: true } } }, orderBy: { createdAt: 'desc' }, take: 100 });
    res.json({ candidates: candidates.map(({ reports, ...c }) => ({ ...c, lastReport: reports[0] || null })) });
  } catch (error) { next(error); }
});
app.get('/api/candidates/:id', authenticate, async (req, res, next) => {
  try {
    const candidate = await prisma.candidate.findFirst({ where: { id: req.params.id, organizationId: orgId(req) }, include: { reports: { orderBy: { createdAt: 'desc' }, take: 5 } } });
    if (!candidate) return res.status(404).json({ error: 'Candidate not found.' });
    res.json({ candidate });
  } catch (error) { next(error); }
});

mountIndependent(app, { prisma, authenticate, fetchGithub, fetchRepository: githubClient.repository, getUsagePayload, retentionDays: RETENTION_DAYS, buildIntelligence, enrich: enrichWithGemini });

app.post('/api/extension/github-report', authenticate, async (req, res, next) => {
  try {
    if (req.authType !== 'api_key') return res.status(403).json({ error: 'Use a ProfileHR extension API key for this endpoint.' });
    const username = text(req.body.username, 40);
    if (!username || !validGithub(username)) return res.status(400).json({ error: 'GitHub username format is not valid.' });
    const candidate = await prisma.candidate.findFirst({
      where: { organizationId: orgId(req), githubUsername: { equals: username, mode: 'insensitive' }, consentAt: { not: null } },
      orderBy: { createdAt: 'desc' }
    });
    if (!candidate) return res.status(404).json({ error: 'No consented candidate submission matches this GitHub username. Ask the candidate to submit their ProfileHR consent form first.' });
    const report = await makeCandidateReport(candidate, orgId(req), req.user.id, 'github', req.body.requestId);
    res.json({ report, usage: await getUsagePayload(orgId(req)) });
  } catch (error) { next(error); }
});

async function makeCandidateReport(candidate, organizationId, userId, platform, requestId) {
  const selected = platform || (candidate.linkedinUrl ? 'linkedin' : 'github');
  if (!['linkedin', 'github'].includes(selected)) throw Object.assign(new Error('Select LinkedIn or GitHub.'), { status: 400 });
  if (candidate.retentionUntil <= new Date()) throw Object.assign(new Error('This candidate submission has expired.'), { status: 410 });
  if (requestId && (typeof requestId !== 'string' || !/^[A-Za-z0-9_-]{16,100}$/.test(requestId))) throw Object.assign(new Error('Invalid request ID.'), {status:400});
  const requestHash=fingerprint({candidateId:candidate.id,selected});
  if(requestId){const prior=await prisma.report.findUnique({where:{organizationId_requestKey:{organizationId,requestKey:requestId}}});if(prior){if(prior.requestHash!==requestHash)throw Object.assign(new Error('Request ID already used.'),{status:409});return prior.reportData;}}
  const github = selected === 'github' && candidate.githubUsername ? await fetchGithub(candidate.githubUsername) : null;
  if (selected === 'github' && !github) throw Object.assign(new Error('No GitHub username supplied.'), { status: 422 });
  const target = { platform: selected, kind: 'profile', url: selected === 'github' ? github.profileUrl : candidate.linkedinUrl, username: candidate.githubUsername };
  const report = buildIntelligence({ target, input: selected === 'linkedin' ? candidate : {}, github, dataSource: 'candidate-provided' });
  const saved=await saveReport(prisma, { organizationId, userId, candidateId: candidate.id, requestKey: requestId || null, requestHash: fingerprint({ candidateId: candidate.id, selected }), source: selected + '-profile', sourceUrl: report.profileUrl, report, retentionUntil: candidate.retentionUntil });
  return saved.reportData;
}
app.post('/api/candidates/:id/report', authenticate, async (req, res, next) => {
  try {
    const candidate = await prisma.candidate.findFirst({ where: { id: req.params.id, organizationId: orgId(req) } });
    if (!candidate) return res.status(404).json({ error: 'Candidate not found.' });
    if (!candidate.consentAt) return res.status(403).json({ error: 'A candidate-submitted consent record is required before analysis.' });
    const report = await makeCandidateReport(candidate, orgId(req), req.user.id, req.body.platform, req.body.requestId);
    return res.json({ report, usage: await getUsagePayload(orgId(req)) });
  } catch (error) { next(error); }
});
async function getUsagePayload(organizationId) {
  const [{ plan }, used] = await Promise.all([currentPlan(organizationId), currentUsage(organizationId)]);
  return { used, quota: plan.quota, remaining: Math.max(0, plan.quota - used) };
}
app.delete('/api/candidates/:id', authenticate, async (req, res, next) => {
  try {
    const candidate = await prisma.candidate.findFirst({ where: { id: req.params.id, organizationId: orgId(req) }, select: { id: true, consentRequestId: true } });
    if (!candidate) return res.status(404).json({ error: 'Candidate not found.' });
    await prisma.$transaction(async (tx) => {
      await tx.candidate.delete({ where: { id: candidate.id } });
      // Retain a minimal consent event while redacting the candidate's direct identifiers.
      await tx.consentRequest.update({ where: { id: candidate.consentRequestId }, data: { candidateName: null, candidateEmail: null, tokenHash: sha256(randomToken()) } });
    });
    res.json({ ok: true, message: 'Candidate profile and reports deleted. A minimal, redacted consent event remains.' });
  } catch (error) { next(error); }
});

billing.mount(app, authenticate, requireOwner);

app.post('/api/team/invites', authenticate, requireOwner, async (req, res, next) => {
  try {
    const { plan } = await currentPlan(orgId(req));
    if (plan.seats <= 1) return res.status(403).json({ error: 'Team seats are available on the Agency plan.' });
    const email = text(req.body.email, 180).toLowerCase();
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) return res.status(400).json({ error: 'Enter a valid team member email.' });
    const [members, existing] = await Promise.all([
      prisma.user.count({ where: { organizationId: orgId(req) } }),
      prisma.teamInvite.findFirst({ where: { organizationId: orgId(req), email, acceptedAt: null, expiresAt: { gt: new Date() } } })
    ]);
    if (members >= plan.seats) return res.status(409).json({ error: `The ${plan.name} plan includes ${plan.seats} seats.` });
    if (existing) return res.status(409).json({ error: 'An active invitation already exists for this email.' });
    const token = randomToken();
    const invite = await prisma.$transaction(async tx => {
      const organizationId=orgId(req);await tx.$queryRaw`SELECT "id" FROM "Organization" WHERE "id" = ${organizationId} FOR UPDATE`;
      const [memberCount,pending]=await Promise.all([tx.user.count({where:{organizationId}}),tx.teamInvite.count({where:{organizationId,acceptedAt:null,expiresAt:{gt:new Date()}}})]);
      if(memberCount+pending>=plan.seats)throw Object.assign(new Error('All team seats are occupied or reserved by open invitations.'),{status:409});
      return tx.teamInvite.create({ data: { organizationId, createdByUserId: req.user.id, email, tokenHash: sha256(token), expiresAt: new Date(Date.now() + 7 * 86400000) } });
    });
    res.status(201).json({ id: invite.id, email, link: `${WEB_ORIGIN}/team/${token}`, expiresAt: invite.expiresAt });
  } catch (error) { next(error); }
});
app.post('/api/team/register/:token', authLimiter, async (req, res, next) => {
  try {
    const invite = await prisma.teamInvite.findUnique({ where: { tokenHash: sha256(req.params.token) }, include: { organization: true } });
    if (!invite || invite.acceptedAt || invite.expiresAt < new Date()) return res.status(404).json({ error: 'Team invitation is invalid or expired.' });
    const name = text(req.body.name, 80);
    const email = text(req.body.email, 180).toLowerCase();
    const password = typeof req.body.password === 'string' ? req.body.password : '';
    if (email !== invite.email) return res.status(400).json({ error: 'Use the email address to which this invitation was issued.' });
    if (name.length < 2 || password.length < 10 || Buffer.byteLength(password, 'utf8') > 72) return res.status(400).json({ error: 'Enter your name and a password of 10–72 UTF-8 bytes.' });
    const existing = await prisma.user.findUnique({ where: { email } });
    if (existing) return res.status(409).json({ error: 'This email already has a ProfileHR account. Ask the workspace owner for an account transfer or contact support.' });
    const { plan } = await currentPlan(invite.organizationId);
    const count = await prisma.user.count({ where: { organizationId: invite.organizationId } });
    if (count >= plan.seats) return res.status(409).json({ error: 'All seats in this workspace are in use.' });
    const passwordHash=await bcrypt.hash(password,12);
    const user = await prisma.$transaction(async (tx) => {
      const organizationId=invite.organizationId;await tx.$queryRaw`SELECT "id" FROM "Organization" WHERE "id" = ${organizationId} FOR UPDATE`;
      const memberCount=await tx.user.count({where:{organizationId}});
      if(memberCount>=plan.seats)throw Object.assign(new Error('All workspace seats are in use.'),{status:409});
      const claimed=await tx.teamInvite.updateMany({where:{id:invite.id,acceptedAt:null,expiresAt:{gt:new Date()}},data:{acceptedAt:new Date()}});
      if(claimed.count!==1)throw Object.assign(new Error('Invitation already used or expired.'),{status:409});
      const created = await tx.user.create({ data: { name, email, passwordHash, organizationId, role: invite.role } });
      return created;
    });
    res.status(201).json({ token: webSession(res,user), user: safeUser(user) });
  } catch (error) { next(error); }
});

app.post('/api/account/delete', authenticate, requireOwner, async (req, res, next) => {
  try {
    if(req.user.role!=='OWNER')return res.status(403).json({error:'Only the workspace owner can delete the workspace.'});
    const sub=await prisma.subscription.findFirst({where:{organizationId:orgId(req),status:{notIn:['CANCELLED','COMPLETED','EXPIRED']}}});
    if(sub)return res.status(409).json({error:'Cancel and confirm all subscriptions before deleting the workspace.'});
    const confirmation = text(req.body.confirmation, 30);
    if (confirmation !== 'DELETE WORKSPACE') return res.status(400).json({ error: 'Type DELETE WORKSPACE to confirm account and candidate-data deletion.' });
    await prisma.organization.delete({ where: { id: orgId(req) } });
    res.json({ ok: true, message: 'Workspace, candidate submissions, reports and workspace keys were deleted.' });
  } catch (error) { next(error); }
});

app.use('/api', (_req,res) => res.status(404).json({error:'API endpoint not found.'}));
app.get('/c/:token', (_req, res) => res.sendFile(path.join(__dirname, '../public/index.html')));
app.get('/team/:token', (_req, res) => res.sendFile(path.join(__dirname, '../public/index.html')));
app.use(express.static(path.join(__dirname, '../public'), { maxAge: '1h', etag: true }));
app.get('*', (_req, res) => res.sendFile(path.join(__dirname, '../public/index.html')));

app.use((err, _req, res, _next) => {
  if (err.type === 'entity.parse.failed') return res.status(400).json({error:'Invalid JSON request body.'});
  if (err.message?.includes('CORS')) return res.status(403).json({ error: 'This origin is not allowed.' });
  if (err.code === 'P2002') return res.status(409).json({ error: 'That record already exists.' });
  if (err.status && err.status >= 400 && err.status <= 503) return res.status(err.status).json({ error: err.message });
  console.error('[ProfileHR error]', { type: err.name || 'Error', code: err.code || 'UNEXPECTED' });
  res.status(500).json({ error: 'An unexpected server error occurred. Try again or contact support.' });
});

if (require.main === module) {
  const server = app.listen(PORT, () => console.log(`ProfileHR Business listening on port ${PORT}`));
  async function shutdown() { server.close(async () => { await prisma.$disconnect(); process.exit(0); }); }
  process.on('SIGINT', shutdown); process.on('SIGTERM', shutdown);
}
module.exports = { app };
