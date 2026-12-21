const { detectPlatform } = require('../public/platform');
const { saveReport, fingerprint, httpError } = require('./report-store');
const { buildReport } = require('./analysis');
const { normalizeJob } = require('./matching');
function cleanLinkedIn(value = {}) {
  if (!value || typeof value !== 'object' || Array.isArray(value)) throw httpError(400, 'LinkedIn information must be an object.');
  const fields = ['name','headline','about','experienceText','education','certifications','posts'];
  const result = {};
  for (const key of fields) {
    if (value[key] != null && (typeof value[key] !== 'string' || value[key].length > 12000)) throw httpError(400, `Invalid ${key}; use text up to 12000 characters.`);
    result[key] = (value[key] || '').trim();
  }
  const skills = value.skills ?? value.linkedinSkills ?? [];
  if (!Array.isArray(skills) || skills.length > 50 || skills.some(s => typeof s !== 'string' || s.length > 80)) throw httpError(400, 'Provide at most 50 skill labels, up to 80 characters each.');
  result.linkedinSkills = [...new Set(skills.map(s => s.trim()).filter(Boolean))];
  return result;
}
function mountIndependent(app, { prisma, authenticate, fetchGithub, fetchRepository, getUsagePayload, retentionDays, buildIntelligence, enrich }) {
  async function analyze(req, res, next) {
    try {
      const body = req.body || {};
      if (body.linkedinUrl && body.githubUrl) throw httpError(400, 'Choose one platform per analysis. Submit one profileUrl.');
      const target = detectPlatform(body.profileUrl || body.linkedinUrl || body.githubUrl);
      if (!target) throw httpError(400, 'Use a GitHub profile/repository or LinkedIn /in/ profile URL.');
      if (body.processingBasisConfirmed !== true) throw httpError(400, 'Confirm your authority to process and save this information.');
      const requestKey = body.requestId;
      if (typeof requestKey !== 'string' || !/^[A-Za-z0-9_-]{16,100}$/.test(requestKey)) throw httpError(400, 'A requestId of 16–100 letters, numbers, underscores or hyphens is required.');
      const organizationId = req.user.organizationId;
      if (target.platform === 'github' && body.linkedinData && Object.keys(body.linkedinData).length) throw httpError(400, 'GitHub analysis cannot include LinkedIn information.');
      const input = target.platform === 'linkedin' ? cleanLinkedIn(body.linkedinData) : {};
      const job = normalizeJob(body.job);
      if (target.platform === 'linkedin' && !Object.values(input).some(v => v.length)) throw httpError(422, 'LinkedIn content is unavailable. Request candidate-provided information using a workspace invitation, then analyze that submission.');
      if (target.platform === 'linkedin' && !['candidate-provided','formally-authorized'].includes(body.dataSource)) throw httpError(400, 'Identify the authorized source of the supplied LinkedIn information.');
      const requestHash = fingerprint({ url: target.url, input, job: body.job || null, ai: body.aiConsent === true, dataSource: body.dataSource || null });
      const prior = await prisma.report.findUnique({ where: { organizationId_requestKey: { organizationId, requestKey } } });
      if (prior) {
        if (prior.retentionUntil && prior.retentionUntil <= new Date()) throw httpError(410, 'This saved analysis has expired. Start a new request.');
        if (prior.requestHash !== requestHash) throw httpError(409, 'This request ID was already used for different inputs.');
        return res.json({ report: prior.reportData, reportId: prior.id, persisted: true, usage: await getUsagePayload(organizationId) });
      }
      const github = target.platform === 'github' ? (target.kind === 'repository' ? await fetchRepository(target) : await fetchGithub(target.username)) : null;
      let report;
      if (buildIntelligence) report = buildIntelligence({ target, input, github, job, dataSource: body.dataSource });
      else {
        report = buildReport(target.platform === 'linkedin' ? { ...input, linkedinUrl: target.url } : {}, github);
        if (target.platform === 'github') delete report.linkedin;
        else delete report.github;
        report.candidate = { name: input.name || github?.name || target.username || 'Submitted professional profile' };
      }
      report.platform = target.platform;
      report.kind = target.kind;
      report.profileUrl = target.url;
      if (enrich) report = await enrich(report, body.aiConsent === true);
      const saved = await saveReport(prisma, { organizationId, userId: req.user.id, requestKey, requestHash, source: `${target.platform}-${target.kind}`, sourceUrl: target.url, report, retentionUntil: new Date(Date.now() + retentionDays * 86400000) });
      res.status(201).json({ report: saved.reportData, reportId: saved.id, persisted: true, usage: await getUsagePayload(organizationId) });
    } catch (error) { next(error); }
  }
  app.post('/api/analyses', authenticate, analyze);
  app.post('/api/profile-url-analysis', authenticate, analyze);
  app.get('/api/reports', authenticate, async (req, res, next) => {
    try {
      const page = Math.max(0, Math.min(100000, Number.parseInt(req.query.page, 10) || 0));
      const reports = await prisma.report.findMany({ where: { organizationId: req.user.organizationId, OR:[{retentionUntil:null},{retentionUntil:{gt:new Date()}}] }, orderBy: [{ createdAt: 'desc' }, { id: 'desc' }], skip: page * 25, take: 26, select: { id: true, source: true, sourceUrl: true, createdAt: true, candidateId: true } });
      res.json({ reports: reports.slice(0, 25), page, hasMore: reports.length > 25 });
    } catch (error) { next(error); }
  });
  app.get('/api/reports/:id', authenticate, async (req, res, next) => {
    try {
      const record = await prisma.report.findFirst({ where: { id: req.params.id, organizationId: req.user.organizationId, OR:[{retentionUntil:null},{retentionUntil:{gt:new Date()}}] } });
      if (!record) throw httpError(404, 'Report not found.');
      res.json({ report: record.reportData, reportId: record.id });
    } catch (error) { next(error); }
  });
  app.delete('/api/reports/:id', authenticate, async (req, res, next) => {
    try {
      const result = await prisma.report.deleteMany({ where: { id: req.params.id, organizationId: req.user.organizationId } });
      if (!result.count) throw httpError(404, 'Report not found.');
      res.json({ ok: true });
    } catch (error) { next(error); }
  });
}
module.exports = { mountIndependent, cleanLinkedIn };
