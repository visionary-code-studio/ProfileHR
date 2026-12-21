const crypto = require('node:crypto');
const bcrypt = require('bcryptjs');
const jwt = require('jsonwebtoken');
const { env } = require('./config');

const sha256 = (value) => crypto.createHash('sha256').update(value).digest('hex');
const randomToken = (prefix = '') => prefix + crypto.randomBytes(32).toString('base64url');
const constantTimeEqual = (a, b) => {
  const left = Buffer.from(String(a || ''));
  const right = Buffer.from(String(b || ''));
  return left.length === right.length && crypto.timingSafeEqual(left, right);
};

function issueSession(user) {
  return jwt.sign({ sub: user.id, ver: user.sessionVersion || 0 }, env('JWT_SECRET'), { algorithm: 'HS256', expiresIn: '12h', issuer: 'profilehr' });
}

function createAuthenticator(getDb = () => require('./store').prisma) {
return async function authenticate(req, res, next) {
  try {
    const header = req.get('authorization') || '';
    const bearer = header.startsWith('Bearer ') ? header.slice(7).trim() : '';
    const cookie = (req.get('cookie') || '').split(';').map(x=>x.trim()).find(x=>x.startsWith('profilehr_session='));
    const token = bearer || (cookie ? cookie.slice('profilehr_session='.length) : '');
    if(!bearer && cookie && !['GET','HEAD','OPTIONS'].includes(req.method) && req.get('origin') !== env('WEB_ORIGIN','http://localhost:4000').replace(/\/$/,''))return res.status(403).json({error:'Request origin does not match this workspace.'});
    if (!token) return res.status(401).json({ error: 'Sign in to continue.' });

    if (token.startsWith('ph_live_')) {
      const prisma = getDb();
      const key = await prisma.apiKey.findUnique({ where: { keyHash: sha256(token) }, include: { user: true } });
      if (!key || key.revokedAt || !key.user.organizationId || key.organizationId !== key.user.organizationId) return res.status(401).json({ error: 'Extension key is invalid or revoked.' });
      const allowed = (req.method === 'POST' && ['/api/analyses','/api/profile-url-analysis','/api/extension/github-report','/api/candidate-requests'].includes(req.path)) || (req.method === 'GET' && (req.path === '/api/me' || /^\/api\/reports(?:\/[^/]+)?$/.test(req.path)));
      if (!allowed) return res.status(403).json({ error: 'This extension key is limited to analysis, reports and candidate requests. Use the web workspace for administration.' });
      await prisma.apiKey.update({ where: { id: key.id }, data: { lastUsedAt: new Date() } });
      req.user = key.user;
      req.authType = 'api_key';
      return next();
    }

    const payload = jwt.verify(token, env('JWT_SECRET'), { issuer: 'profilehr', algorithms: ['HS256'] });
    const prisma = getDb();
    const user = await prisma.user.findUnique({ where: { id: payload.sub } });
    if (!user || !user.organizationId || (payload.ver || 0) !== (user.sessionVersion || 0)) return res.status(401).json({ error: 'Your session is no longer valid. Sign in again.' });
    req.user = user;
    req.authType = 'session';
    return next();
  } catch (error) {
    if (error.name === 'JsonWebTokenError' || error.name === 'TokenExpiredError') return res.status(401).json({ error: 'Your session has expired. Sign in again.' });
    return next(error);
  }
};
}
const authenticate = createAuthenticator();

function requireOwner(req, res, next) {
  if (req.user?.role !== 'OWNER' && req.user?.role !== 'ADMIN') return res.status(403).json({ error: 'An organisation owner or administrator is required.' });
  next();
}

module.exports = { sha256, randomToken, constantTimeEqual, issueSession, authenticate, createAuthenticator, requireOwner, bcrypt };
